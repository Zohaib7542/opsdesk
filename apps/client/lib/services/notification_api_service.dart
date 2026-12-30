import 'package:dio/dio.dart';

class NotificationApiService {
  final Dio dio;

  NotificationApiService({
    required String baseUrl,
    required String token,
  }) : dio = Dio(
          BaseOptions(
            baseUrl: baseUrl,
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/json',
            },
          ),
        );

  Future<Map<String, dynamic>> getNotifications() async {
    final response = await dio.get(
      '/api/notifications',
    );

    return Map<String, dynamic>.from(response.data);
  }

  Future<int> getUnreadCount() async {
    final response = await dio.get(
      '/api/notifications/unread-count',
    );

    return response.data['unreadCount'] as int;
  }

  Future<void> markAsRead(String id) async {
    await dio.patch(
      '/api/notifications/$id/read',
    );
  }

  Future<void> markAllAsRead() async {
    await dio.patch(
      '/api/notifications/read-all',
    );
  }
}