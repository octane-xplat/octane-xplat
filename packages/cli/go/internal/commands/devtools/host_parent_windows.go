package devtools

import (
	"errors"

	"golang.org/x/sys/windows"
)

func hostParent(pid int) (alive func() bool, release func(), err error) {
	if pid <= 0 {
		return nil, nil, errors.New("cannot identify the launching process")
	}
	parent, err := windows.OpenProcess(windows.SYNCHRONIZE|windows.PROCESS_QUERY_LIMITED_INFORMATION, false, uint32(pid))
	if errors.Is(err, windows.ERROR_INVALID_PARAMETER) {
		// Windows retains the creator's PID after it exits.
		return func() bool { return false }, func() {}, nil
	}
	if err != nil {
		return nil, nil, err
	}
	release = func() { _ = windows.CloseHandle(parent) }
	var parentCreated, hostCreated, exited, kernel, user windows.Filetime
	if err := windows.GetProcessTimes(parent, &parentCreated, &exited, &kernel, &user); err != nil {
		release()
		return nil, nil, err
	}
	if err := windows.GetProcessTimes(windows.CurrentProcess(), &hostCreated, &exited, &kernel, &user); err != nil {
		release()
		return nil, nil, err
	}
	// Reject a reused PID before trusting the handle.
	if parentCreated.Nanoseconds() > hostCreated.Nanoseconds() {
		return func() bool { return false }, release, nil
	}
	return func() bool {
		state, err := windows.WaitForSingleObject(parent, 0)
		return err == nil && state == uint32(windows.WAIT_TIMEOUT)
	}, release, nil
}
