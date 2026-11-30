from django.urls import path

from apps.files.views import AttachmentListCreateView, FileContentView

urlpatterns = [
    path("files/", AttachmentListCreateView.as_view(), name="files"),
    path("files/<uuid:pk>/content/", FileContentView.as_view(), name="file-content"),
]
