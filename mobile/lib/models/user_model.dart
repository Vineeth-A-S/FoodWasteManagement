class UserModel {
  final int id;
  final String username;
  final String email;
  final String firstName;
  final String lastName;
  final String role;
  final String organizationName;
  final String displayName;
  final String phone;
  final String neighborhood;
  final String addressPrivate;
  final double latitude;
  final double longitude;
  final double serviceRadiusKm;
  final List<String> preferredCategories;
  final bool verified;

  UserModel({
    required this.id,
    required this.username,
    required this.email,
    required this.firstName,
    required this.lastName,
    required this.role,
    required this.organizationName,
    required this.displayName,
    required this.phone,
    required this.neighborhood,
    required this.addressPrivate,
    required this.latitude,
    required this.longitude,
    required this.serviceRadiusKm,
    required this.preferredCategories,
    required this.verified,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: (json['id'] as num).toInt(),
      username: (json['username'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      firstName: (json['first_name'] ?? '').toString(),
      lastName: (json['last_name'] ?? '').toString(),
      role: (json['role'] ?? 'consumer').toString(),
      organizationName: (json['organization_name'] ?? '').toString(),
      displayName: (json['display_name'] ?? json['username'] ?? '').toString(),
      phone: (json['phone'] ?? '').toString(),
      neighborhood: (json['neighborhood'] ?? 'JP Nagar, Bengaluru').toString(),
      addressPrivate: (json['address_private'] ?? '').toString(),
      latitude: (json['latitude'] as num?)?.toDouble() ?? 12.9063,
      longitude: (json['longitude'] as num?)?.toDouble() ?? 77.5857,
      serviceRadiusKm: (json['service_radius_km'] as num?)?.toDouble() ?? 3.0,
      preferredCategories: (json['preferred_categories'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const [],
      verified: json['verified'] == true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'username': username,
      'email': email,
      'first_name': firstName,
      'last_name': lastName,
      'role': role,
      'organization_name': organizationName,
      'display_name': displayName,
      'phone': phone,
      'neighborhood': neighborhood,
      'address_private': addressPrivate,
      'latitude': latitude,
      'longitude': longitude,
      'service_radius_km': serviceRadiusKm,
      'preferred_categories': preferredCategories,
      'verified': verified,
    };
  }

  bool get isRetailerOrAdmin => role == 'retailer' || role == 'admin';
}
