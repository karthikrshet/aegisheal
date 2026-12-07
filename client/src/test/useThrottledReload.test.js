import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useThrottledReload } from '../hooks/useThrottledReload.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useThrottledReload', () => {
  it('runs the trailing reload with the latest callback (inline callbacks change every render)', () => {
    const oldReload = vi.fn();
    const newReload = vi.fn();
    const { result, rerender } = renderHook(({ reload }) => useThrottledReload(reload, 1000), { initialProps: { reload: oldReload } });

    act(() => result.current()); // immediate
    act(() => result.current()); // queued
    rerender({ reload: newReload }); // e.g. DashboardPage passes a new arrow function each render
    act(() => vi.advanceTimersByTime(1000));

    expect(oldReload).toHaveBeenCalledTimes(1);
    expect(newReload).toHaveBeenCalledTimes(1);
  });

  it('never reloads more than once per window, including right after a trailing reload', () => {
    const reload = vi.fn();
    const { result } = renderHook(() => useThrottledReload(reload, 1000));

    act(() => result.current());
    act(() => result.current());
    act(() => vi.advanceTimersByTime(1000)); // trailing reload
    expect(reload).toHaveBeenCalledTimes(2);

    act(() => result.current()); // an event straight after must wait for the next window
    expect(reload).toHaveBeenCalledTimes(2);
    act(() => vi.advanceTimersByTime(1000));
    expect(reload).toHaveBeenCalledTimes(3);
  });
});
