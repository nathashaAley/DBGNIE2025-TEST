"""
URL configuration for db_monitoring_backend project.
"""
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('authentication.urls')),
    path('api/monitoring/', include('authentication.monitoring_urls')),  # Direct monitoring access
]