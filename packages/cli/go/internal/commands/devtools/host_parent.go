package devtools

import (
	"context"
	"os"
	"time"
)

// The pipe is the explicit lease, but an inherited copy of its writer may
// survive the tool that launched the host. Watch both lifetimes.
func watchHostParent(ctx context.Context, cancel context.CancelFunc) error {
	alive, release, err := hostParent(os.Getppid())
	if err != nil {
		return err
	}
	if !alive() {
		release()
		cancel()
		return nil
	}
	go func() {
		defer release()
		ticker := time.NewTicker(250 * time.Millisecond)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if !alive() {
					cancel()
					return
				}
			}
		}
	}()
	return nil
}
