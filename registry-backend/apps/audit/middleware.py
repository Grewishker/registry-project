import threading

_thread_locals = threading.local()


def get_current_request():
    return getattr(_thread_locals, "request", None)


class CurrentRequestMiddleware:
    """
    Django signals (post_save/post_delete) don't receive the request, but
    audit logging needs to know WHO did something and from WHERE. This
    middleware stashes the current request in a thread-local so
    apps/audit/signals.py can read it back out. Standard, well-understood
    pattern (equivalent to what django-crum does) — no extra dependency.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        _thread_locals.request = request
        try:
            response = self.get_response(request)
        finally:
            _thread_locals.request = None
        return response
