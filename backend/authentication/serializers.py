from rest_framework import serializers
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from .models import User, DBAUpdate, DBAUpdateReadStatus, DBAUpdateDismissedStatus


class UserSerializer(serializers.ModelSerializer):
    """
    Serializer for User model
    """
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'role', 'department', 'phone', 'is_active', 'date_joined')
        read_only_fields = ('id', 'date_joined')


class LoginSerializer(serializers.Serializer):
    """
    Serializer for user login
    """
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        
        if email and password:
            user = authenticate(username=email, password=password)
            
            if not user:
                raise serializers.ValidationError(
                    'Unable to log in with provided credentials.'
                )
            
            if not user.is_active:
                raise serializers.ValidationError(
                    'User account is disabled.'
                )
            
            attrs['user'] = user
            return attrs
        else:
            raise serializers.ValidationError(
                'Must include "email" and "password".'
            )


class RegisterSerializer(serializers.ModelSerializer):
    """
    Serializer for user registration
    """
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)
    
    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'password_confirm', 'first_name', 'last_name', 'role', 'department', 'phone')
    
    def validate(self, attrs):
        password = attrs.get('password')
        password_confirm = attrs.get('password_confirm')
        
        if password != password_confirm:
            raise serializers.ValidationError(
                "Password fields didn't match."
            )
        
        try:
            validate_password(password)
        except ValidationError as e:
            raise serializers.ValidationError(e.messages)
        
        return attrs
    
    def create(self, validated_data):
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')
        
        user = User.objects.create_user(
            password=password,
            **validated_data
        )
        return user


class PasswordChangeSerializer(serializers.Serializer):
    """
    Serializer for password change
    """
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    new_password_confirm = serializers.CharField(write_only=True)
    
    def validate(self, attrs):
        old_password = attrs.get('old_password')
        new_password = attrs.get('new_password')
        new_password_confirm = attrs.get('new_password_confirm')
        
        if new_password != new_password_confirm:
            raise serializers.ValidationError(
                "New password fields didn't match."
            )
        
        user = self.context['request'].user
        if not user.check_password(old_password):
            raise serializers.ValidationError(
                "Old password is incorrect."
            )
        
        try:
            validate_password(new_password, user)
        except ValidationError as e:
            raise serializers.ValidationError(e.messages)
        
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    """
    Serializer for user profile updates
    """
    class Meta:
        model = User
        fields = ('first_name', 'last_name', 'department', 'phone')
        
    def update(self, instance, validated_data):
        instance.first_name = validated_data.get('first_name', instance.first_name)
        instance.last_name = validated_data.get('last_name', instance.last_name)
        instance.department = validated_data.get('department', instance.department)
        instance.phone = validated_data.get('phone', instance.phone)
        instance.save()
        return instance


class ForgotPasswordSerializer(serializers.Serializer):
    """
    Serializer for forgot password request
    """
    email = serializers.EmailField()
    
    def validate_email(self, value):
        try:
            user = User.objects.get(email=value)
            if not user.is_active:
                raise serializers.ValidationError("This account is inactive.")
        except User.DoesNotExist:
            raise serializers.ValidationError("No account found with this email address.")
        return value


class ResetPasswordSerializer(serializers.Serializer):
    """
    Serializer for password reset
    """
    token = serializers.UUIDField()
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)
    
    def validate(self, attrs):
        new_password = attrs.get('new_password')
        confirm_password = attrs.get('confirm_password')
        
        if new_password != confirm_password:
            raise serializers.ValidationError("Password fields didn't match.")
        
        try:
            validate_password(new_password)
        except ValidationError as e:
            raise serializers.ValidationError(e.messages)
        
        return attrs


class DBAUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for DBA updates
    """
    sent_by_name = serializers.CharField(read_only=True)
    is_read = serializers.SerializerMethodField()
    is_dismissed = serializers.SerializerMethodField()
    
    class Meta:
        model = DBAUpdate
        fields = [
            'id', 'client_name', 'instance_name', 'update_type', 'message',
            'sent_by', 'sent_by_name', 'created_at', 'is_active', 'is_read', 'is_dismissed'
        ]
        read_only_fields = ['id', 'sent_by', 'sent_by_name', 'created_at']
    
    def get_is_read(self, obj):
        """
        Check if current user has read this update
        """
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return DBAUpdateReadStatus.objects.filter(
                update=obj, user=request.user
            ).exists()
        return False
    
    def get_is_dismissed(self, obj):
        """
        Check if current user has dismissed this update
        """
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return DBAUpdateDismissedStatus.objects.filter(
                update=obj, user=request.user
            ).exists()
        return False
    
    def create(self, validated_data):
        """
        Set the sent_by field to current user
        """
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['sent_by'] = request.user
        return super().create(validated_data)


class DBAUpdateCreateSerializer(serializers.ModelSerializer):
    """
    Simplified serializer for creating DBA updates
    """
    class Meta:
        model = DBAUpdate
        fields = ['client_name', 'instance_name', 'update_type', 'message']
    
    def create(self, validated_data):
        """
        Set the sent_by field to current user
        """
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['sent_by'] = request.user
        return super().create(validated_data)


class DBAUpdateReadStatusSerializer(serializers.ModelSerializer):
    """
    Serializer for marking updates as read
    """
    class Meta:
        model = DBAUpdateReadStatus
        fields = ['update', 'user', 'read_at']
        read_only_fields = ['user', 'read_at']
    
    def create(self, validated_data):
        """
        Set the user field to current user
        """
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['user'] = request.user
        return super().create(validated_data)


class DBAUpdateDismissedStatusSerializer(serializers.ModelSerializer):
    """
    Serializer for marking updates as dismissed/closed
    """
    class Meta:
        model = DBAUpdateDismissedStatus
        fields = ['update', 'user', 'dismissed_at']
        read_only_fields = ['user', 'dismissed_at']
    
    def create(self, validated_data):
        """
        Set the user field to current user
        """
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['user'] = request.user
        return super().create(validated_data)