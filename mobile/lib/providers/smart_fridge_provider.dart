import 'dart:io';

import 'package:flutter/foundation.dart';

import '../models/smart_fridge_models.dart';
import '../services/api_client.dart';

/// State provider for Smart Fridge, Tesseract OCR scanning, and >2-day reminders.
class SmartFridgeProvider extends ChangeNotifier {
  List<FridgeItemModel> _items = [];
  List<FridgeItemModel> _alerts = [];
  List<FridgeNotificationModel> _notifications = [];
  ShelfLifeReferenceModel? _reference;
  OcrDraftModel? _activeDraft;

  bool _loading = false;
  bool _scanning = false;
  String? _error;
  String? _toast;

  List<FridgeItemModel> get items => _items;
  List<FridgeItemModel> get alerts => _alerts;
  List<FridgeNotificationModel> get notifications => _notifications;
  List<FridgeNotificationModel> get unreadNotifications =>
      _notifications.where((n) => !n.isRead).toList();
  ShelfLifeReferenceModel? get reference => _reference;
  OcrDraftModel? get activeDraft => _activeDraft;
  bool get loading => _loading;
  bool get scanning => _scanning;
  String? get error => _error;
  String? get toast => _toast;

  void clearActiveDraft() {
    _activeDraft = null;
    notifyListeners();
  }

  void clearMessages() {
    _error = null;
    _toast = null;
    notifyListeners();
  }

  void clearUserSessionData() {
    _items = [];
    _alerts = [];
    _notifications = [];
    _activeDraft = null;
    notifyListeners();
  }

  Future<void> fetchItems() async {
    _loading = true;
    notifyListeners();
    try {
      final data = await ApiClient.request('/smart-fridge/items/');
      if (data is List) {
        _items = data
            .map((e) => FridgeItemModel.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> fetchAlerts() async {
    try {
      final data = await ApiClient.request('/smart-fridge/items/alerts/');
      if (data is List) {
        _alerts = data
            .map((e) => FridgeItemModel.fromJson(e as Map<String, dynamic>))
            .toList();
        notifyListeners();
      }
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<void> fetchNotifications() async {
    try {
      final data = await ApiClient.request('/smart-fridge/notifications/');
      if (data is List) {
        _notifications = data
            .map((e) =>
                FridgeNotificationModel.fromJson(e as Map<String, dynamic>))
            .toList();
        notifyListeners();
      }
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<void> markNotificationRead(int notificationId) async {
    try {
      final data = await ApiClient.request(
        '/smart-fridge/notifications/$notificationId/read/',
        method: 'POST',
      ) as Map<String, dynamic>;
      final updated = FridgeNotificationModel.fromJson(data);
      _notifications = _notifications
          .map((n) => n.id == updated.id ? updated : n)
          .toList();
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<void> markAllNotificationsRead() async {
    try {
      await ApiClient.request(
        '/smart-fridge/notifications/read-all/',
        method: 'POST',
      );
      _notifications = _notifications
          .map((n) => FridgeNotificationModel(
                id: n.id,
                fridgeItem: n.fridgeItem,
                itemName: n.itemName,
                itemStatus: n.itemStatus,
                itemQuantity: n.itemQuantity,
                itemUnit: n.itemUnit,
                purchaseDate: n.purchaseDate,
                notificationType: n.notificationType,
                title: n.title,
                message: n.message,
                daysInFridge: n.daysInFridge,
                isRead: true,
              ))
          .toList();
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<void> fetchReference() async {
    try {
      final data = await ApiClient.request('/smart-fridge/reference/')
          as Map<String, dynamic>;
      _reference = ShelfLifeReferenceModel.fromJson(data);
      notifyListeners();
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<bool> scanReceiptOcr({
    File? imageFile,
    String? rawText,
    String? sampleKey,
    String? source,
  }) async {
    _scanning = true;
    _error = null;
    notifyListeners();
    try {
      Map<String, dynamic> data;
      if (imageFile != null) {
        data = await ApiClient.multipartPost(
          '/smart-fridge/ocr-drafts/scan/',
          fields: {
            if (rawText != null && rawText.isNotEmpty) 'raw_text': rawText,
            'source': source ?? 'receipt_upload',
          },
          file: imageFile,
        ) as Map<String, dynamic>;
      } else {
        data = await ApiClient.request(
          '/smart-fridge/ocr-drafts/scan/',
          method: 'POST',
          body: {
            'raw_text': rawText ?? '',
            'sample_key': sampleKey ?? '',
            'source': source ?? 'text_paste',
          },
        ) as Map<String, dynamic>;
      }
      _activeDraft = OcrDraftModel.fromJson(data);
      _scanning = false;
      notifyListeners();
      return true;
    } catch (e) {
      _scanning = false;
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> confirmOcrDraft({
    required int draftId,
    required List<Map<String, dynamic>> items,
  }) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/smart-fridge/ocr-drafts/$draftId/confirm/',
        method: 'POST',
        body: {'items': items},
      ) as Map<String, dynamic>;
      final createdList = (data['created_items'] as List<dynamic>? ?? [])
          .map((e) => FridgeItemModel.fromJson(e as Map<String, dynamic>))
          .toList();
      _activeDraft = null;
      _items = [...createdList, ..._items];
      _toast =
          'Saved ${createdList.length} items to your fridge with purchase dates & reminders.';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> addManualItem(Map<String, dynamic> payload) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/smart-fridge/items/',
        method: 'POST',
        body: payload,
      ) as Map<String, dynamic>;
      final created = FridgeItemModel.fromJson(data);
      _items.insert(0, created);
      _toast = 'Added "${created.name}" to your fridge.';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> performAction({
    required int itemId,
    required String actionType,
    Map<String, dynamic> payload = const {},
  }) async {
    _error = null;
    try {
      final data = await ApiClient.request(
        '/smart-fridge/items/$itemId/$actionType/',
        method: 'POST',
        body: payload,
      ) as Map<String, dynamic>;
      final itemJson = data['item'] is Map<String, dynamic>
          ? data['item'] as Map<String, dynamic>
          : data;
      final updated = FridgeItemModel.fromJson(itemJson);
      _items = _items.map((it) => it.id == updated.id ? updated : it).toList();
      _alerts = _alerts
          .where((a) => !(a.id == updated.id && updated.status != 'monitoring'))
          .toList();
      _toast = data['message']?.toString() ??
          'Updated "${updated.name}" (${updated.status}).';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<Map<String, dynamic>?> exportRecords() async {
    _error = null;
    try {
      final data = await ApiClient.request('/smart-fridge/items/export/')
          as Map<String, dynamic>;
      return data;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return null;
    }
  }

  Future<bool> purgeRecords() async {
    _error = null;
    try {
      await ApiClient.request('/smart-fridge/items/purge/', method: 'DELETE');
      _items = [];
      _alerts = [];
      _notifications = [];
      _activeDraft = null;
      _toast = 'All your fridge items and scan history have been cleared.';
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }
}
