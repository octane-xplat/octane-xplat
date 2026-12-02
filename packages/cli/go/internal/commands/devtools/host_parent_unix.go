//go:build darwin || linux

package devtools

import "os"

func hostParent(pid int) (alive func() bool, release func(), err error) {
	// The kernel changes our PPID on reparenting. Checking our own PPID
	// avoids mistaking a reused process ID for the original parent.
	return func() bool { return pid > 1 && os.Getppid() == pid }, func() {}, nil
}
