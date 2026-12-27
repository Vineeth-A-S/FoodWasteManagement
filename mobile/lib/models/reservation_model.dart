class ReservationModel {
  final int id;
  final int listing;
  final String listingTitle;
  final String listingCategory;
  final String listingUnit;
  final String listingModule;
  final String donorName;
  final int recipient;
  final String recipientName;
  final double quantity;
  final String claimRoute;
  final String collectionWindowStart;
  final String collectionWindowEnd;
  final String pickupCode;
  final String status;
  final double amountPaid;
  final double confirmedWeightKg;
  final bool packagingOk;
  final String handoverNotes;
  final String pickupAddress;
  final double exactLatitude;
  final double exactLongitude;
  final String neighborhood;
  final bool? returnedToPool;

  ReservationModel({
    required this.id,
    required this.listing,
    required this.listingTitle,
    required this.listingCategory,
    required this.listingUnit,
    required this.listingModule,
    required this.donorName,
    required this.recipient,
    required this.recipientName,
    required this.quantity,
    required this.claimRoute,
    required this.collectionWindowStart,
    required this.collectionWindowEnd,
    required this.pickupCode,
    required this.status,
    required this.amountPaid,
    required this.confirmedWeightKg,
    required this.packagingOk,
    required this.handoverNotes,
    required this.pickupAddress,
    required this.exactLatitude,
    required this.exactLongitude,
    required this.neighborhood,
    this.returnedToPool,
  });

  static double _toDouble(dynamic value, [double fallback = 0.0]) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '') ?? fallback;
  }

  factory ReservationModel.fromJson(Map<String, dynamic> json) {
    return ReservationModel(
      id: (json['id'] as num).toInt(),
      listing: (json['listing'] as num?)?.toInt() ?? 0,
      listingTitle: (json['listing_title'] ?? '').toString(),
      listingCategory: (json['listing_category'] ?? '').toString(),
      listingUnit: (json['listing_unit'] ?? 'units').toString(),
      listingModule: (json['listing_module'] ?? '').toString(),
      donorName: (json['donor_name'] ?? '').toString(),
      recipient: (json['recipient'] as num?)?.toInt() ?? 0,
      recipientName: (json['recipient_name'] ?? '').toString(),
      quantity: _toDouble(json['quantity'], 1.0),
      claimRoute: (json['claim_route'] ?? 'sale').toString(),
      collectionWindowStart: (json['collection_window_start'] ?? '').toString(),
      collectionWindowEnd: (json['collection_window_end'] ?? '').toString(),
      pickupCode: (json['pickup_code'] ?? '').toString(),
      status: (json['status'] ?? 'confirmed').toString(),
      amountPaid: _toDouble(json['amount_paid']),
      confirmedWeightKg: _toDouble(json['confirmed_weight_kg']),
      packagingOk: json['packaging_ok'] != false,
      handoverNotes: (json['handover_notes'] ?? '').toString(),
      pickupAddress: (json['pickup_address'] ?? '').toString(),
      exactLatitude: _toDouble(json['exact_latitude']),
      exactLongitude: _toDouble(json['exact_longitude']),
      neighborhood: (json['neighborhood'] ?? '').toString(),
      returnedToPool: json['returned_to_pool'] is bool
          ? json['returned_to_pool'] as bool
          : null,
    );
  }
}
