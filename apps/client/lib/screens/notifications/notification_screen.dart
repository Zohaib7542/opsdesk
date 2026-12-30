import 'package:flutter/material.dart';
import '../../services/notification_api_service.dart';

class NotificationScreen extends StatefulWidget {
  final NotificationApiService apiService;

  const NotificationScreen({
    super.key,
    required this.apiService,
  });

  @override
  State<NotificationScreen> createState() =>
      _NotificationScreenState();
}

class _NotificationScreenState
    extends State<NotificationScreen> {
  List<dynamic> notifications = [];

  int unreadCount = 0;

  bool isLoading = true;

  @override
  void initState() {
    super.initState();
    loadNotifications();
  }

  Future<void> loadNotifications() async {
    try {
      final result =
          await widget.apiService.getNotifications();

      if (!mounted) return;

      setState(() {
        notifications =
            List<dynamic>.from(result['notifications']);

        unreadCount = result['unreadCount'];
        isLoading = false;
      });
    } catch (error) {
      if (!mounted) return;

      setState(() {
        isLoading = false;
      });

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to load notifications: $error'),
        ),
      );
    }
  }

  Future<void> markAsRead(
    String id,
    int index,
  ) async {
    try {
      await widget.apiService.markAsRead(id);

      if (!mounted) return;

      setState(() {
        notifications[index]['isRead'] = true;
        unreadCount--;
      });
    } catch (error) {
      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not update notification'),
        ),
      );
    }
  }

  Future<void> markAllAsRead() async {
    try {
      await widget.apiService.markAllAsRead();

      if (!mounted) return;

      setState(() {
        for (final notification in notifications) {
          notification['isRead'] = true;
        }

        unreadCount = 0;
      });
    } catch (error) {
      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not update notifications'),
        ),
      );
    }
  }

  IconData getNotificationIcon(String type) {
    switch (type) {
      case 'ticket_assigned':
        return Icons.assignment_ind_outlined;

      case 'ticket_status_changed':
        return Icons.sync;

      case 'ticket_commented':
        return Icons.comment_outlined;

      case 'ticket_priority_changed':
        return Icons.flag_outlined;

      case 'sla_warning':
        return Icons.warning_amber_outlined;

      case 'sla_breached':
        return Icons.error_outline;

      default:
        return Icons.notifications_outlined;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Notifications ($unreadCount)'),
        actions: [
          TextButton(
            onPressed:
                unreadCount > 0 ? markAllAsRead : null,
            child: const Text('Mark all read'),
          ),
        ],
      ),
      body: isLoading
          ? const Center(
              child: CircularProgressIndicator(),
            )
          : notifications.isEmpty
              ? const Center(
                  child: Text('No notifications yet'),
                )
              : RefreshIndicator(
                  onRefresh: loadNotifications,
                  child: ListView.builder(
                    itemCount: notifications.length,
                    itemBuilder: (context, index) {
                      final item = notifications[index];

                      final isRead = item['isRead'] == true;

                      return ListTile(
                        leading: CircleAvatar(
                          child: Icon(
                            getNotificationIcon(
                              item['type'] ?? '',
                            ),
                          ),
                        ),
                        title: Text(
                          item['title'] ?? '',
                          style: TextStyle(
                            fontWeight: isRead
                                ? FontWeight.normal
                                : FontWeight.bold,
                          ),
                        ),
                        subtitle: Text(
                          item['message'] ?? '',
                        ),
                        trailing: isRead
                            ? const Icon(Icons.done)
                            : const Icon(
                                Icons.circle,
                                size: 10,
                                color: Colors.blue,
                              ),
                        onTap: () {
                          if (!isRead) {
                            markAsRead(
                              item['_id'],
                              index,
                            );
                          }
                        },
                      );
                    },
                  ),
                ),
    );
  }
}