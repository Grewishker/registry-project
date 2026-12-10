from .models import Notification


def notify(user, title: str, message: str = "", notif_type: str = Notification.TYPE_INFO) -> Notification:
    """The one function every module in the platform should call to alert
    a user — keeps notification creation in one place if the delivery
    mechanism (in-app only today) grows to include email/SMS later."""
    return Notification.objects.create(user=user, title=title, message=message, type=notif_type)
