import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:path_provider/path_provider.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../providers/smart_fridge_provider.dart';
import '../../utils/labels.dart';
import '../../widgets/empty_state.dart';
import '../../widgets/message_banner.dart';
import '../../widgets/status_badge.dart';
import 'fridge_item_card.dart';
import 'receipt_scanner_sheet.dart';

const _statusFilters = [
  {'id': '', 'label': 'All Items'},
  {'id': 'monitoring', 'label': 'Tracking'},
  {'id': 'consumed', 'label': 'Eaten'},
  {'id': 'donated', 'label': 'Shared Free'},
  {'id': 'discarded', 'label': 'Tossed'},
];

class SmartFridgeScreen extends StatefulWidget {
  const SmartFridgeScreen({super.key});

  @override
  State<SmartFridgeScreen> createState() => _SmartFridgeScreenState();
}

class _SmartFridgeScreenState extends State<SmartFridgeScreen> {
  bool _showManual = false;
  String _statusFilter = '';
  int? _lastUserId;

  final _nameCtrl = TextEditingController();
  final _qtyCtrl = TextEditingController(text: '1');
  String _storageLocation = 'fridge';
  DateTime _purchaseDate = DateTime.now();
  bool _isSealed = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadAll());
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _qtyCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    final auth = context.read<AuthProvider>();
    final fridge = context.read<SmartFridgeProvider>();
    await fridge.fetchReference();
    if (auth.user != null) {
      await Future.wait([
        fridge.fetchItems(),
        fridge.fetchAlerts(),
        fridge.fetchNotifications(),
      ]);
    }
  }

  Future<void> _handleAction(
      int itemId, String actionType, Map<String, dynamic> payload) async {
    final ok = await context.read<SmartFridgeProvider>().performAction(
          itemId: itemId,
          actionType: actionType,
          payload: payload,
        );
    if (ok) await _loadAll();
  }

  Future<void> _handleExport() async {
    final fridge = context.read<SmartFridgeProvider>();
    final auth = context.read<AuthProvider>();
    final data = await fridge.exportRecords();
    if (data == null || !mounted) return;

    final jsonStr = const JsonEncoder.withIndent('  ').convert(data);
    String savedPath = '';
    try {
      final dir = await getApplicationDocumentsDirectory();
      final file = File(
          '${dir.path}/my_fridge_${auth.user?.username ?? "home"}.json');
      await file.writeAsString(jsonStr);
      savedPath = file.path;
    } catch (_) {}

    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Exported Smart-Fridge Data'),
        content: SizedBox(
          width: double.maxFinite,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (savedPath.isNotEmpty) ...[
                Text('Saved to:\n$savedPath',
                    style: const TextStyle(fontSize: 12)),
                const SizedBox(height: 10),
              ],
              Flexible(
                child: SingleChildScrollView(
                  child: Text(
                    jsonStr.length > 2000
                        ? '${jsonStr.substring(0, 2000)}\n...(truncated preview)'
                        : jsonStr,
                    style: AppTheme.monoFont(size: 10.5),
                  ),
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  Future<void> _confirmPurge() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Clear My List'),
        content: const Text(
          'Remove all items and scan history from your fridge?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: HarvestPalette.of(ctx).urgent),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Clear'),
          ),
        ],
      ),
    );
    if (confirmed == true && mounted) {
      await context.read<SmartFridgeProvider>().purgeRecords();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final auth = context.watch<AuthProvider>();
    final fridge = context.watch<SmartFridgeProvider>();

    if (_lastUserId != auth.user?.id) {
      _lastUserId = auth.user?.id;
      WidgetsBinding.instance.addPostFrameCallback((_) => _loadAll());
    }

    final unread = fridge.unreadNotifications;
    final filteredItems = _statusFilter.isEmpty
        ? fridge.items
        : fridge.items.where((it) => it.status == _statusFilter).toList();
    final monitoringCount =
        fridge.items.where((it) => it.status == 'monitoring').length;
    final consumedCount =
        fridge.items.where((it) => it.status == 'consumed').length;

    return RefreshIndicator(
      color: p.primary,
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Row(
            children: [
              Icon(Icons.kitchen, color: p.info, size: 24),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'My Smart Fridge',
                  style: AppTheme.displayFont(size: 22, color: p.text),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Scan grocery receipts, track what you eat or keep, and get a reminder whenever an item has been in your fridge for more than 2 days.',
            style: TextStyle(color: p.textMuted, fontSize: 13),
          ),
          const SizedBox(height: 12),

          if (auth.user != null)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                FilledButton.icon(
                  onPressed: () => startCameraReceiptScan(context),
                  style: FilledButton.styleFrom(backgroundColor: p.primary),
                  icon: const Icon(Icons.camera_alt_outlined, size: 17),
                  label: const Text('Scan a Receipt'),
                ),
                OutlinedButton.icon(
                  onPressed: () => setState(() => _showManual = !_showManual),
                  icon: const Icon(Icons.add, size: 17),
                  label: const Text('Add Manually'),
                ),
                OutlinedButton.icon(
                  onPressed: _handleExport,
                  icon: const Icon(Icons.download_outlined, size: 16),
                  label: const Text('Download My List'),
                ),
                OutlinedButton.icon(
                  onPressed: _confirmPurge,
                  style: OutlinedButton.styleFrom(
                    backgroundColor: p.urgentSoft,
                    foregroundColor: p.urgent,
                    side: BorderSide(color: p.urgentBorder),
                  ),
                  icon: const Icon(Icons.delete_outline, size: 16),
                  label: const Text('Clear My List'),
                ),
              ],
            )
          else
            FilledButton(
              onPressed: () => auth.demoLogin('household_ananya'),
              style: FilledButton.styleFrom(backgroundColor: p.primary),
              child: const Text('Try as Ananya Rao'),
            ),
          const SizedBox(height: 12),

          if (fridge.toast != null)
            MessageBanner(
              type: BannerType.success,
              onDismiss: fridge.clearMessages,
              child: Text(fridge.toast!),
            ),
          if (fridge.error != null)
            MessageBanner(
              type: BannerType.error,
              onDismiss: fridge.clearMessages,
              child: Text(fridge.error!),
            ),

          if (auth.user != null && unread.isNotEmpty)
            MessageBanner(
              type: BannerType.warn,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.notifications_active,
                          size: 18, color: p.urgent),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          'Reminders: ${unread.length} ${unread.length == 1 ? "item has" : "items have"} been in your fridge over 2 days',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Align(
                    alignment: Alignment.centerRight,
                    child: TextButton.icon(
                      onPressed: () => fridge.markAllNotificationsRead(),
                      style: TextButton.styleFrom(
                        minimumSize: const Size(0, 30),
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                      ),
                      icon: const Icon(Icons.done_all, size: 15),
                      label: const Text('Mark all read',
                          style: TextStyle(fontSize: 12)),
                    ),
                  ),
                  ...unread.map(
                    (notif) => Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: p.surface,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: p.yellowTagBorder),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(notif.itemName,
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w700)),
                              ),
                              StatusBadge(
                                value: 'expired',
                                label: '${notif.daysInFridge} days in fridge',
                                mono: true,
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(notif.message,
                              style:
                                  TextStyle(color: p.textMuted, fontSize: 12)),
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              if (notif.itemStatus == 'monitoring') ...[
                                FilledButton(
                                  onPressed: () => _handleAction(
                                      notif.fridgeItem, 'consume', const {}),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: p.primary,
                                    minimumSize: const Size(0, 32),
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10),
                                  ),
                                  child: const Text('Ate It',
                                      style: TextStyle(fontSize: 11.5)),
                                ),
                                FilledButton(
                                  onPressed: () => _handleAction(
                                      notif.fridgeItem, 'offer-donation', {
                                    'confirm_sealed_or_safe': true,
                                  }),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: p.yellowTag,
                                    foregroundColor: p.yellowTagInk,
                                    minimumSize: const Size(0, 32),
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10),
                                  ),
                                  child: const Text('Share Free',
                                      style: TextStyle(fontSize: 11.5)),
                                ),
                              ],
                              OutlinedButton(
                                onPressed: () =>
                                    fridge.markNotificationRead(notif.id),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 32),
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 10),
                                ),
                                child: const Text('Got it',
                                    style: TextStyle(fontSize: 11.5)),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),

          if (_showManual && auth.user != null) ...[
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Add an Item to Your Fridge',
                      style: AppTheme.displayFont(size: 17, color: p.text)),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: _nameCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Item Name',
                      hintText: 'e.g., Curd, Tomatoes, Milk',
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          controller: _qtyCtrl,
                          keyboardType: const TextInputType.numberWithOptions(
                              decimal: true),
                          decoration:
                              const InputDecoration(labelText: 'How many?'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          value: _storageLocation,
                          decoration:
                              const InputDecoration(labelText: 'Stored in'),
                          items: const [
                            DropdownMenuItem(
                                value: 'fridge', child: Text('Fridge')),
                            DropdownMenuItem(
                                value: 'freezer', child: Text('Freezer')),
                            DropdownMenuItem(
                                value: 'pantry', child: Text('Pantry')),
                          ],
                          onChanged: (v) =>
                              setState(() => _storageLocation = v ?? 'fridge'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  InkWell(
                    onTap: () async {
                      final picked = await showDatePicker(
                        context: context,
                        initialDate: _purchaseDate,
                        firstDate:
                            DateTime.now().subtract(const Duration(days: 60)),
                        lastDate: DateTime.now(),
                      );
                      if (picked != null) {
                        setState(() => _purchaseDate = picked);
                      }
                    },
                    child: InputDecorator(
                      decoration: const InputDecoration(
                        labelText: 'Date Bought',
                        suffixIcon: Icon(Icons.calendar_today, size: 17),
                      ),
                      child:
                          Text(DateFormat('yyyy-MM-dd').format(_purchaseDate)),
                    ),
                  ),
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: _isSealed,
                    activeColor: p.primary,
                    title: const Text(
                      'Unopened / still sealed (can be shared free with neighbors)',
                      style: TextStyle(fontSize: 13),
                    ),
                    onChanged: (v) => setState(() => _isSealed = v ?? true),
                  ),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: p.primary),
                      onPressed: () async {
                        final name = _nameCtrl.text.trim();
                        if (name.isEmpty) return;
                        final ok = await fridge.addManualItem({
                          'name': name,
                          'category': 'produce',
                          'quantity': double.tryParse(_qtyCtrl.text) ?? 1,
                          'storage_location': _storageLocation,
                          'purchase_date':
                              DateFormat('yyyy-MM-dd').format(_purchaseDate),
                          'is_sealed': _isSealed,
                        });
                        if (ok) {
                          _nameCtrl.clear();
                          setState(() => _showManual = false);
                          await _loadAll();
                        }
                      },
                      child: const Text('Add Item'),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
          ],

          if (auth.user == null)
            EmptyState(
              icon: Icons.kitchen_outlined,
              title: 'Sign in to track your groceries',
              description:
                  'Snap a receipt or add items from home to get reminders when food stays in your fridge over 2 days.',
              action: FilledButton(
                onPressed: () => auth.demoLogin('household_ananya'),
                style: FilledButton.styleFrom(backgroundColor: p.primary),
                child: const Text('Try Sample Home Account'),
              ),
            )
          else if (fridge.items.isEmpty)
            EmptyState(
              icon: Icons.document_scanner_outlined,
              title: 'Your fridge list is empty',
              description:
                  'Scan a grocery receipt or add an item manually to start getting friendly reminders.',
              action: FilledButton(
                onPressed: () => startCameraReceiptScan(context),
                style: FilledButton.styleFrom(backgroundColor: p.primary),
                child: const Text('Scan Your First Receipt'),
              ),
            )
          else ...[
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: _statusFilters.map((sf) {
                  final id = sf['id']!;
                  final active = _statusFilter == id;
                  return Padding(
                    padding: const EdgeInsets.only(right: 6, bottom: 10),
                    child: ChoiceChip(
                      label: Text(sf['label']!),
                      selected: active,
                      selectedColor: p.primarySoft,
                      onSelected: (_) => setState(() => _statusFilter = id),
                    ),
                  );
                }).toList(),
              ),
            ),
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text(
                '$monitoringCount tracking · $consumedCount eaten',
                style: TextStyle(
                  color: p.textMuted,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            if (filteredItems.isEmpty)
              HarvestCard(
                child: Text('No items in this category yet.',
                    style: TextStyle(color: p.textMuted)),
              )
            else
              ...filteredItems.map(
                (item) => Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: FridgeItemCard(item: item, onAction: _handleAction),
                ),
              ),
          ],

          if (fridge.reference != null) ...[
            const SizedBox(height: 8),
            HarvestCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('How Long Common Foods Usually Last',
                      style: AppTheme.displayFont(size: 17, color: p.text)),
                  const SizedBox(height: 2),
                  Text(
                    'We send reminders after 2 days in your fridge',
                    style: TextStyle(color: p.textMuted, fontSize: 12),
                  ),
                  const SizedBox(height: 10),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: DataTable(
                      columnSpacing: 18,
                      headingRowHeight: 38,
                      dataRowMinHeight: 36,
                      dataRowMaxHeight: 44,
                      columns: const [
                        DataColumn(label: Text('Food')),
                        DataColumn(label: Text('Type')),
                        DataColumn(label: Text('Best Stored In')),
                        DataColumn(label: Text('Usually Lasts')),
                      ],
                      rows: fridge.reference!.shelfLifeTable
                          .take(12)
                          .map(
                            (r) => DataRow(
                              cells: [
                                DataCell(Text(r.normalizedName,
                                    style: const TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w600))),
                                DataCell(Text(
                                    FriendlyLabels.category(r.category),
                                    style: const TextStyle(fontSize: 12.5))),
                                DataCell(Text(
                                    FriendlyLabels.storage(r.storageLocation),
                                    style: const TextStyle(fontSize: 12.5))),
                                DataCell(Text('${r.shelfLifeDays} days',
                                    style: AppTheme.monoFont(size: 11.5))),
                              ],
                            ),
                          )
                          .toList(),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
