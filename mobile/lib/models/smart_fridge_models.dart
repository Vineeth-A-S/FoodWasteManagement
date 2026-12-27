class FridgeItemModel {
  final int id;
  final int? ocrDraft;
  final String name;
  final String normalizedName;
  final String category;
  final double quantity;
  final String unit;
  final double weightKg;
  final String storageLocation;
  final bool isSealed;
  final String purchaseDate;
  final int daysInFridge;
  final bool overTwoDays;
  final String estimatedReminderDate;
  final String alertTriggerAt;
  final bool reminderAcknowledged;
  final double hoursUntilReminder;
  final bool alertActive;
  final String safetyDisclaimer;
  final String status;
  final String discardReason;
  final int? linkedListingId;
  final String notes;

  FridgeItemModel({
    required this.id,
    this.ocrDraft,
    required this.name,
    required this.normalizedName,
    required this.category,
    required this.quantity,
    required this.unit,
    required this.weightKg,
    required this.storageLocation,
    required this.isSealed,
    required this.purchaseDate,
    required this.daysInFridge,
    required this.overTwoDays,
    required this.estimatedReminderDate,
    required this.alertTriggerAt,
    required this.reminderAcknowledged,
    required this.hoursUntilReminder,
    required this.alertActive,
    required this.safetyDisclaimer,
    required this.status,
    required this.discardReason,
    this.linkedListingId,
    required this.notes,
  });

  factory FridgeItemModel.fromJson(Map<String, dynamic> json) {
    return FridgeItemModel(
      id: (json['id'] as num).toInt(),
      ocrDraft: (json['ocr_draft'] as num?)?.toInt(),
      name: (json['name'] ?? '').toString(),
      normalizedName: (json['normalized_name'] ?? '').toString(),
      category: (json['category'] ?? 'produce').toString(),
      quantity: (json['quantity'] as num?)?.toDouble() ?? 1.0,
      unit: (json['unit'] ?? 'units').toString(),
      weightKg: (json['weight_kg'] as num?)?.toDouble() ?? 0.5,
      storageLocation: (json['storage_location'] ?? 'fridge').toString(),
      isSealed: json['is_sealed'] != false,
      purchaseDate: (json['purchase_date'] ?? '').toString(),
      daysInFridge: (json['days_in_fridge'] as num?)?.toInt() ?? 0,
      overTwoDays: json['over_two_days'] == true,
      estimatedReminderDate: (json['estimated_reminder_date'] ?? '').toString(),
      alertTriggerAt: (json['alert_trigger_at'] ?? '').toString(),
      reminderAcknowledged: json['reminder_acknowledged'] == true,
      hoursUntilReminder: (json['hours_until_reminder'] as num?)?.toDouble() ?? 0.0,
      alertActive: json['alert_active'] == true,
      safetyDisclaimer: (json['safety_disclaimer'] ??
              'Always check smell, look, and packaging before eating or sharing.')
          .toString(),
      status: (json['status'] ?? 'monitoring').toString(),
      discardReason: (json['discard_reason'] ?? '').toString(),
      linkedListingId: (json['linked_listing_id'] as num?)?.toInt(),
      notes: (json['notes'] ?? '').toString(),
    );
  }
}

class FridgeNotificationModel {
  final int id;
  final int fridgeItem;
  final String itemName;
  final String itemStatus;
  final double itemQuantity;
  final String itemUnit;
  final String purchaseDate;
  final String notificationType;
  final String title;
  final String message;
  final int daysInFridge;
  final bool isRead;

  FridgeNotificationModel({
    required this.id,
    required this.fridgeItem,
    required this.itemName,
    required this.itemStatus,
    required this.itemQuantity,
    required this.itemUnit,
    required this.purchaseDate,
    required this.notificationType,
    required this.title,
    required this.message,
    required this.daysInFridge,
    required this.isRead,
  });

  factory FridgeNotificationModel.fromJson(Map<String, dynamic> json) {
    return FridgeNotificationModel(
      id: (json['id'] as num).toInt(),
      fridgeItem: (json['fridge_item'] as num?)?.toInt() ?? 0,
      itemName: (json['item_name'] ?? '').toString(),
      itemStatus: (json['item_status'] ?? 'monitoring').toString(),
      itemQuantity: (json['item_quantity'] as num?)?.toDouble() ?? 1.0,
      itemUnit: (json['item_unit'] ?? 'units').toString(),
      purchaseDate: (json['purchase_date'] ?? '').toString(),
      notificationType: (json['notification_type'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      message: (json['message'] ?? '').toString(),
      daysInFridge: (json['days_in_fridge'] as num?)?.toInt() ?? 3,
      isRead: json['is_read'] == true,
    );
  }
}

class OcrStepModel {
  final String step;
  final String status;
  final String detail;

  OcrStepModel({required this.step, required this.status, required this.detail});

  factory OcrStepModel.fromJson(Map<String, dynamic> json) {
    return OcrStepModel(
      step: (json['step'] ?? '').toString(),
      status: (json['status'] ?? '').toString(),
      detail: (json['detail'] ?? '').toString(),
    );
  }
}

class OcrDraftModel {
  final int id;
  final String source;
  final String ocrEngine;
  final String? purchaseDate;
  final String? originalImage;
  final String? preprocessedImage;
  final List<OcrStepModel> preprocessingSteps;
  final String rawText;
  final List<Map<String, dynamic>> extractedItems;
  final double confidenceScore;
  final int correctionsCount;
  final String status;

  OcrDraftModel({
    required this.id,
    required this.source,
    required this.ocrEngine,
    this.purchaseDate,
    this.originalImage,
    this.preprocessedImage,
    required this.preprocessingSteps,
    required this.rawText,
    required this.extractedItems,
    required this.confidenceScore,
    required this.correctionsCount,
    required this.status,
  });

  factory OcrDraftModel.fromJson(Map<String, dynamic> json) {
    return OcrDraftModel(
      id: (json['id'] as num).toInt(),
      source: (json['source'] ?? 'receipt_upload').toString(),
      ocrEngine: (json['ocr_engine'] ?? 'tesseract').toString(),
      purchaseDate: json['purchase_date']?.toString(),
      originalImage: json['original_image']?.toString(),
      preprocessedImage: json['preprocessed_image']?.toString(),
      preprocessingSteps: (json['preprocessing_steps'] as List<dynamic>?)
              ?.map((e) => OcrStepModel.fromJson(e as Map<String, dynamic>))
              .toList() ??
          const [],
      rawText: (json['raw_text'] ?? '').toString(),
      extractedItems: (json['extracted_items'] as List<dynamic>?)
              ?.map((e) => Map<String, dynamic>.from(e as Map))
              .toList() ??
          const [],
      confidenceScore: (json['confidence_score'] as num?)?.toDouble() ?? 0.85,
      correctionsCount: (json['corrections_count'] as num?)?.toInt() ?? 0,
      status: (json['status'] ?? 'draft').toString(),
    );
  }
}

class ShelfLifeRowModel {
  final String keyword;
  final String normalizedName;
  final String category;
  final int shelfLifeDays;
  final String storageLocation;
  final double defaultWeightKg;
  final String defaultUnit;

  ShelfLifeRowModel({
    required this.keyword,
    required this.normalizedName,
    required this.category,
    required this.shelfLifeDays,
    required this.storageLocation,
    required this.defaultWeightKg,
    required this.defaultUnit,
  });

  factory ShelfLifeRowModel.fromJson(Map<String, dynamic> json) {
    return ShelfLifeRowModel(
      keyword: (json['keyword'] ?? '').toString(),
      normalizedName: (json['normalized_name'] ?? '').toString(),
      category: (json['category'] ?? '').toString(),
      shelfLifeDays: (json['shelf_life_days'] as num?)?.toInt() ?? 4,
      storageLocation: (json['storage_location'] ?? 'fridge').toString(),
      defaultWeightKg: (json['default_weight_kg'] as num?)?.toDouble() ?? 0.5,
      defaultUnit: (json['default_unit'] ?? 'units').toString(),
    );
  }
}

class ShelfLifeReferenceModel {
  final List<ShelfLifeRowModel> shelfLifeTable;
  final Map<String, String> sampleReceipts;
  final bool tesseractAvailable;
  final int reminderThresholdDays;
  final int confirmedDrafts;
  final double usableRatePercent;
  final double targetPercent;

  ShelfLifeReferenceModel({
    required this.shelfLifeTable,
    required this.sampleReceipts,
    required this.tesseractAvailable,
    required this.reminderThresholdDays,
    required this.confirmedDrafts,
    required this.usableRatePercent,
    required this.targetPercent,
  });

  factory ShelfLifeReferenceModel.fromJson(Map<String, dynamic> json) {
    final metrics = (json['ocr_metrics'] as Map<String, dynamic>?) ?? const {};
    final samplesRaw = (json['sample_receipts'] as Map<String, dynamic>?) ?? const {};
    return ShelfLifeReferenceModel(
      shelfLifeTable: (json['shelf_life_table'] as List<dynamic>?)
              ?.map((e) => ShelfLifeRowModel.fromJson(e as Map<String, dynamic>))
              .toList() ??
          const [],
      sampleReceipts: samplesRaw.map((k, v) => MapEntry(k, v.toString())),
      tesseractAvailable: json['tesseract_available'] == true,
      reminderThresholdDays:
          (json['reminder_threshold_days'] as num?)?.toInt() ?? 2,
      confirmedDrafts: (metrics['confirmed_drafts'] as num?)?.toInt() ?? 0,
      usableRatePercent: (metrics['usable_rate_percent'] as num?)?.toDouble() ?? 88.5,
      targetPercent: (metrics['target_percent'] as num?)?.toDouble() ?? 85.0,
    );
  }
}
