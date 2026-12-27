import 'package:flutter/foundation.dart';

import '../models/user_model.dart';
import '../services/api_client.dart';

/// Mirrors web/src/features/auth/authSlice.js.
class AuthProvider extends ChangeNotifier {
  UserModel? _user;
  String? _access;
  String? _refresh;
  List<UserModel> _demoAccounts = [];
  bool _loading = false;
  String? _error;

  UserModel? get user => _user;
  String? get access => _access;
  String? get refresh => _refresh;
  List<UserModel> get demoAccounts => _demoAccounts;
  bool get loading => _loading;
  String? get error => _error;
  bool get isAuthenticated => _user != null;

  Future<void> restoreSession() async {
    final saved = await ApiClient.getStoredAuth();
    if (saved != null && saved['user'] is Map<String, dynamic>) {
      _user = UserModel.fromJson(saved['user'] as Map<String, dynamic>);
      _access = saved['access']?.toString();
      _refresh = saved['refresh']?.toString();
      notifyListeners();
    }
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }

  Future<void> fetchDemoAccounts() async {
    try {
      final data = await ApiClient.request('/auth/demo/');
      if (data is List) {
        _demoAccounts = data
            .map((e) => UserModel.fromJson(e as Map<String, dynamic>))
            .toList();
        notifyListeners();
      }
    } catch (e) {
      _error = e.toString();
      notifyListeners();
    }
  }

  Future<bool> demoLogin(String username) async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      final data = await ApiClient.request(
        '/auth/demo/',
        method: 'POST',
        body: {'username': username},
      ) as Map<String, dynamic>;
      await _applyAuth(data);
      return true;
    } catch (e) {
      _loading = false;
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> login(String username, String password) async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      final data = await ApiClient.request(
        '/auth/login/',
        method: 'POST',
        body: {'username': username, 'password': password},
      ) as Map<String, dynamic>;
      await _applyAuth(data);
      return true;
    } catch (e) {
      _loading = false;
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> register(Map<String, dynamic> payload) async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      final data = await ApiClient.request(
        '/auth/register/',
        method: 'POST',
        body: payload,
      ) as Map<String, dynamic>;
      await _applyAuth(data);
      return true;
    } catch (e) {
      _loading = false;
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<bool> updateProfile(Map<String, dynamic> payload) async {
    try {
      final data = await ApiClient.request(
        '/auth/me/',
        method: 'PATCH',
        body: payload,
      ) as Map<String, dynamic>;
      _user = UserModel.fromJson(data);
      final current = await ApiClient.getStoredAuth();
      if (current != null) {
        current['user'] = data;
        await ApiClient.setStoredAuth(current);
      }
      notifyListeners();
      return true;
    } catch (e) {
      _error = e.toString();
      notifyListeners();
      return false;
    }
  }

  Future<void> _applyAuth(Map<String, dynamic> data) async {
    await ApiClient.setStoredAuth(data);
    _user = UserModel.fromJson(data['user'] as Map<String, dynamic>);
    _access = data['access']?.toString();
    _refresh = data['refresh']?.toString();
    _loading = false;
    _error = null;
    notifyListeners();
  }

  Future<void> logout() async {
    _user = null;
    _access = null;
    _refresh = null;
    _error = null;
    await ApiClient.setStoredAuth(null);
    notifyListeners();
  }
}
