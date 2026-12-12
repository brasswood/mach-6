use std::alloc::{GlobalAlloc, Layout, System};
use std::backtrace::Backtrace;
use std::cell::{Cell, RefCell};

#[derive(Debug)]
pub(crate) enum AllocationKind {
    Alloc,
    AllocZeroed,
    Realloc { old_size: usize },
}

pub(crate) struct Allocation {
    pub(crate) kind: AllocationKind,
    pub(crate) size: usize,
    pub(crate) backtrace: Backtrace,
}

thread_local! {
    pub(crate) static TRACK_ALLOCATIONS: Cell<bool> =
        const { Cell::new(false) };
    pub(crate) static ALLOC_TRACES: RefCell<Vec<Allocation>> =
        const { RefCell::new(Vec::new()) };
}

struct TrackingAllocator;

fn record_allocation(kind: AllocationKind, size: usize) {
    let _ = TRACK_ALLOCATIONS.with(|track| {
        if !track.replace(false) {
            return;
        }
        let _ = ALLOC_TRACES.with(|traces| {
            traces.borrow_mut().push(Allocation {
                kind,
                size,
                backtrace: Backtrace::force_capture(),
            });
        });

        track.set(true);
    });
}

unsafe impl GlobalAlloc for TrackingAllocator {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        record_allocation(AllocationKind::Alloc, layout.size());
        unsafe { System.alloc(layout) }
    }

    unsafe fn alloc_zeroed(&self, layout: Layout) -> *mut u8 {
        record_allocation(AllocationKind::AllocZeroed, layout.size());
        unsafe { System.alloc_zeroed(layout) }
    }

    unsafe fn realloc(
        &self,
        ptr: *mut u8,
        layout: Layout,
        new_size: usize
    ) -> *mut u8 {
        record_allocation(
            AllocationKind::Realloc {
                old_size: layout.size(),
            },
            new_size
        );
        unsafe { System.realloc(ptr, layout, new_size) }
    }

    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        unsafe { System.dealloc(ptr, layout) }
    }
}

#[cfg(feature = "track_allocations")]
#[global_allocator]
static ALLOCATOR: TrackingAllocator = TrackingAllocator;

macro_rules! trace_allocations {
    ($label:expr, $expr:expr $(,)?) => {{
        #[cfg(feature = "track_allocations")]
        {
            $crate::tracking_alloc::ALLOC_TRACES.with(|traces| traces.borrow_mut().clear());

            $crate::tracking_alloc::TRACK_ALLOCATIONS.set(true);
            let result = $expr;
            $crate::tracking_alloc::TRACK_ALLOCATIONS.set(false);

            let mut traces = $crate::tracking_alloc::ALLOC_TRACES.take();

            let ignored = std::env::var("ALLOC_IGNORE").unwrap_or_default();

            let ignored: Vec<&str> = ignored
                .split(',')
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .collect();

            if !ignored.is_empty() {
                traces.retain(|trace| {
                    let backtrace = trace.backtrace.to_string();

                    !ignored.iter().any(|item| backtrace.contains(item))
                });
            }

            eprintln!("ALLOCATION REPORT FOR {}", $label);
            eprintln!("Total allocation calls: {}", traces.len());
            for (i, trace) in traces.iter().enumerate() {
                eprintln!(
                    "Allocation #{}: {:?} ({} bytes)\n{}",
                    i + 1,
                    trace.kind,
                    trace.size,
                    trace.backtrace,
                );
            }

            result
        }
        #[cfg(not(feature = "track_allocations"))]
        {
            $expr
        }
    }}
}

pub(crate) use trace_allocations;