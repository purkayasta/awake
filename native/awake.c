/* One process owns one non-inheritable power request. EOF releases it. */
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0601
#include <windows.h>
#include <stdio.h>

int main(void)
{
    int result = 1;
    BOOL active = FALSE;
    DWORD failure = ERROR_SUCCESS;
    HANDLE input = GetStdHandle(STD_INPUT_HANDLE);
    HANDLE request = INVALID_HANDLE_VALUE;
    REASON_CONTEXT reason = {0};
    char byte;
    DWORD count = 0;

    if (input == NULL || input == INVALID_HANDLE_VALUE || GetFileType(input) != FILE_TYPE_PIPE) {
        fputs("Awake requires a parent-owned input pipe.\n", stderr);
        return 1;
    }
    reason.Version = POWER_REQUEST_CONTEXT_VERSION;
    reason.Flags = POWER_REQUEST_CONTEXT_SIMPLE_STRING;
    reason.Reason.SimpleReasonString = L"VS Code Awake is enabled";
    request = PowerCreateRequest(&reason);
    if (request == INVALID_HANDLE_VALUE) {
        failure = GetLastError();
        goto cleanup;
    }
    if (!SetHandleInformation(request, HANDLE_FLAG_INHERIT, 0)) {
        failure = GetLastError();
        goto cleanup;
    }
    if (!PowerSetRequest(request, PowerRequestSystemRequired)) {
        failure = GetLastError();
        goto cleanup;
    }
    active = TRUE;
    if (fputs("AWAKE_READY\n", stdout) == EOF || fflush(stdout) == EOF) {
        goto cleanup;
    }
    /* Read once: the parent sends no data; closing the pipe is the stop signal. */
    if (!ReadFile(input, &byte, sizeof byte, &count, NULL)) {
        failure = GetLastError();
        if (failure != ERROR_BROKEN_PIPE) goto cleanup;
        failure = ERROR_SUCCESS;
    }
    if (count != 0) {
        fputs("Unexpected input; releasing power request.\n", stderr);
        goto cleanup;
    }
    result = 0;

cleanup:
    if (failure != ERROR_SUCCESS) {
        fprintf(stderr, "Windows power request failed (error %lu).\n", (unsigned long)failure);
    }
    if (active && !PowerClearRequest(request, PowerRequestSystemRequired)) {
        fprintf(stderr, "PowerClearRequest failed (error %lu).\n", (unsigned long)GetLastError());
        result = 1;
    }
    if (request != INVALID_HANDLE_VALUE && !CloseHandle(request)) {
        fprintf(stderr, "CloseHandle failed (error %lu).\n", (unsigned long)GetLastError());
        result = 1;
    }
    return result;
}
