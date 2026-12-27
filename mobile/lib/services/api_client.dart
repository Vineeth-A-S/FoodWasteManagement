import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../config/app_config.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  ApiException(this.message, {this.statusCode});

  @override
  String toString() => message;
}

class ApiClient {
  static String _serverUrl = AppConfig.defaultServerUrl;

  static String get serverUrl => _serverUrl;
  static String get apiBase => '${_normalizeUrl(_serverUrl)}/api';

  static String _normalizeUrl(String url) {
    final trimmed = url.trim();
    if (trimmed.isEmpty) return AppConfig.defaultServerUrl;
    return trimmed.endsWith('/')
        ? trimmed.substring(0, trimmed.length - 1)
        : trimmed;
  }

  static Future<void> loadServerUrl() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(AppConfig.serverUrlStorageKey);
    if (saved != null && saved.trim().isNotEmpty) {
      _serverUrl = _normalizeUrl(saved);
    }
  }

  static Future<void> setServerUrl(String url) async {
    _serverUrl = _normalizeUrl(url);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(AppConfig.serverUrlStorageKey, _serverUrl);
  }

  /// Resolves relative `/media/...` URLs against the configured Django server.
  static String resolveMediaUrl(String url) {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      // Rewrite localhost/127.0.0.1 URLs emitted by Django dev server for Android
      return url
          .replaceFirst('http://127.0.0.1:8000', _serverUrl)
          .replaceFirst('http://localhost:8000', _serverUrl);
    }
    if (url.startsWith('/')) {
      return '$_serverUrl$url';
    }
    return '$_serverUrl/$url';
  }

  static Future<Map<String, dynamic>?> getStoredAuth() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(AppConfig.authStorageKey);
      if (raw == null || raw.isEmpty) return null;
      return jsonDecode(raw) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }

  static Future<void> setStoredAuth(Map<String, dynamic>? payload) async {
    final prefs = await SharedPreferences.getInstance();
    if (payload == null) {
      await prefs.remove(AppConfig.authStorageKey);
    } else {
      await prefs.setString(AppConfig.authStorageKey, jsonEncode(payload));
    }
  }

  static Future<String?> _refreshAccessToken() async {
    final stored = await getStoredAuth();
    final refresh = stored?['refresh']?.toString();
    if (refresh == null || refresh.isEmpty) return null;

    try {
      final uri = Uri.parse('$apiBase/auth/refresh/');
      final res = await http
          .post(
            uri,
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'refresh': refresh}),
          )
          .timeout(const Duration(seconds: 12));
      if (res.statusCode < 200 || res.statusCode >= 300) return null;
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      final newAccess = data['access']?.toString();
      if (newAccess == null || newAccess.isEmpty) return null;
      stored!['access'] = newAccess;
      await setStoredAuth(stored);
      return newAccess;
    } catch (_) {
      return null;
    }
  }

  static dynamic _parseBody(http.Response res) {
    final contentType = res.headers['content-type'] ?? '';
    if (contentType.contains('application/json') && res.body.isNotEmpty) {
      return jsonDecode(utf8.decode(res.bodyBytes));
    }
    return utf8.decode(res.bodyBytes);
  }

  static String _extractError(dynamic data, int statusCode) {
    if (data is Map<String, dynamic>) {
      if (data['detail'] != null) return data['detail'].toString();
      return data.entries
          .map((e) {
            final v = e.value;
            return '${e.key}: ${v is List ? v.join(', ') : v}';
          })
          .join(' | ');
    }
    return 'Request failed ($statusCode)';
  }

  static Future<dynamic> request(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
    bool retried = false,
  }) async {
    final stored = await getStoredAuth();
    final access = stored?['access']?.toString();
    final headers = <String, String>{
      'Content-Type': 'application/json',
      if (access != null && access.isNotEmpty) 'Authorization': 'Bearer $access',
    };

    final uri = Uri.parse('$apiBase$path');
    final encoded = body != null ? jsonEncode(body) : null;

    http.Response response;
    try {
      switch (method.toUpperCase()) {
        case 'POST':
          response = await http
              .post(uri, headers: headers, body: encoded)
              .timeout(const Duration(seconds: 20));
          break;
        case 'PATCH':
          response = await http
              .patch(uri, headers: headers, body: encoded)
              .timeout(const Duration(seconds: 20));
          break;
        case 'PUT':
          response = await http
              .put(uri, headers: headers, body: encoded)
              .timeout(const Duration(seconds: 20));
          break;
        case 'DELETE':
          response = await http
              .delete(uri, headers: headers, body: encoded)
              .timeout(const Duration(seconds: 20));
          break;
        default:
          response = await http
              .get(uri, headers: headers)
              .timeout(const Duration(seconds: 20));
      }
    } on SocketException {
      throw ApiException(
        'Cannot reach Django API at $_serverUrl. Verify the server is running or update the Server URL in settings.',
      );
    } catch (e) {
      throw ApiException('Network error: $e');
    }

    if (response.statusCode == 401 && stored?['refresh'] != null && !retried) {
      final newAccess = await _refreshAccessToken();
      if (newAccess != null) {
        return request(path, method: method, body: body, retried: true);
      }
    }

    final data = _parseBody(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(_extractError(data, response.statusCode),
          statusCode: response.statusCode);
    }
    return data;
  }

  static Future<dynamic> multipartPost(
    String path, {
    required Map<String, String> fields,
    File? file,
    String fileField = 'image',
    bool retried = false,
  }) async {
    final stored = await getStoredAuth();
    final access = stored?['access']?.toString();
    final uri = Uri.parse('$apiBase$path');
    final req = http.MultipartRequest('POST', uri);

    if (access != null && access.isNotEmpty) {
      req.headers['Authorization'] = 'Bearer $access';
    }
    req.fields.addAll(fields);
    if (file != null) {
      req.files.add(await http.MultipartFile.fromPath(fileField, file.path));
    }

    http.Response response;
    try {
      final streamed = await req.send().timeout(const Duration(seconds: 30));
      response = await http.Response.fromStream(streamed);
    } on SocketException {
      throw ApiException(
        'Cannot reach Django API at $_serverUrl for image upload.',
      );
    } catch (e) {
      throw ApiException('Upload error: $e');
    }

    if (response.statusCode == 401 && stored?['refresh'] != null && !retried) {
      final newAccess = await _refreshAccessToken();
      if (newAccess != null) {
        return multipartPost(
          path,
          fields: fields,
          file: file,
          fileField: fileField,
          retried: true,
        );
      }
    }

    final data = _parseBody(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(_extractError(data, response.statusCode),
          statusCode: response.statusCode);
    }
    return data;
  }
}
