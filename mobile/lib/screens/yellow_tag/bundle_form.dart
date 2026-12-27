import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../config/app_theme.dart';
import '../../models/user_model.dart';
import '../../widgets/message_banner.dart';
import '../../widgets/status_badge.dart';

/// Mirrors web/src/features/yellowTag/BundleForm.jsx.
/// Includes donor location fields required by SurplusListingSerializer so
/// publishing works cleanly against the unmodified Django REST API.
class BundleForm extends StatefulWidget {
  final UserModel user;
  final bool disabled;
  final Future<bool> Function(Map<String, dynamic> payload) onPublish;

  const BundleForm({
    super.key,
    required this.user,
    required this.disabled,
    required this.onPublish,
  });

  @override
  State<BundleForm> createState() => _BundleFormState();
}

class _BundleFormState extends State<BundleForm> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _qtyCtrl = TextEditingController(text: '3');
  final _unitCtrl = TextEditingController(text: 'bundles');
  final _weightCtrl = TextEditingController(text: '1.0');
  final _preValCtrl = TextEditingController(text: '400');
  final _priceCtrl = TextEditingController(text: '120');
  final _allergensCtrl = TextEditingController(text: 'Wheat (Gluten), Dairy');
  final _storageCtrl = TextEditingController(
      text: 'Kept refrigerated at 4 C; consume within collection day.');

  String _category = 'bakery';
  String _route = 'sale_or_donation';
  DateTime _deadline = DateTime.now().add(const Duration(hours: 4));

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _qtyCtrl.dispose();
    _unitCtrl.dispose();
    _weightCtrl.dispose();
    _preValCtrl.dispose();
    _priceCtrl.dispose();
    _allergensCtrl.dispose();
    _storageCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDeadline() async {
    final date = await showDatePicker(
      context: context,
      initialDate: _deadline,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 7)),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(_deadline),
    );
    if (time == null || !mounted) return;
    setState(() {
      _deadline =
          DateTime(date.year, date.month, date.day, time.hour, time.minute);
    });
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final u = widget.user;
    final ok = await widget.onPublish({
      'title': _titleCtrl.text.trim(),
      'description': _descCtrl.text.trim(),
      'category': _category,
      'total_quantity': double.tryParse(_qtyCtrl.text) ?? 3,
      'unit': _unitCtrl.text.trim().isEmpty ? 'bundles' : _unitCtrl.text.trim(),
      'unit_weight_kg': double.tryParse(_weightCtrl.text) ?? 1.0,
      'allergens': _allergensCtrl.text.trim(),
      'storage_notes': _storageCtrl.text.trim(),
      'collection_deadline': _deadline.toUtc().toIso8601String(),
      'pre_discount_value': double.tryParse(_preValCtrl.text) ?? 0,
      'sale_price':
          _route == 'donation' ? 0 : (double.tryParse(_priceCtrl.text) ?? 0),
      'route': _route,
      'donation_eligible': _route != 'sale',
      // Location fields required by Django SurplusListingSerializer
      'neighborhood': u.neighborhood,
      'pickup_address_private':
          u.addressPrivate.isNotEmpty ? u.addressPrivate : u.neighborhood,
      'latitude': u.latitude,
      'longitude': u.longitude,
    });
    if (ok && mounted) {
      _titleCtrl.clear();
      _descCtrl.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final fmt = DateFormat('dd MMM yyyy, hh:mm a');

    return HarvestCard(
      yellowAccent: true,
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              spacing: 8,
              runSpacing: 6,
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  'Post a Surprise Bag Deal',
                  style: AppTheme.displayFont(size: 18, color: p.text),
                ),
                const StatusBadge(
                  value: 'yellow_tag',
                  label: 'Quick 1-minute listing',
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _titleCtrl,
              decoration: const InputDecoration(
                labelText: 'Deal Title *',
                hintText: 'e.g., Closing-Time Artisan Pastry Bag',
              ),
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? 'Required' : null,
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              value: _category,
              decoration: const InputDecoration(labelText: 'Food Type *'),
              items: const [
                DropdownMenuItem(value: 'bakery', child: Text('Bakery')),
                DropdownMenuItem(
                    value: 'prepared_food', child: Text('Cooked Meals / Buffet')),
                DropdownMenuItem(
                    value: 'dairy', child: Text('Dairy & Chilled')),
                DropdownMenuItem(
                    value: 'produce', child: Text('Fruits & Veggies')),
                DropdownMenuItem(
                    value: 'mixed_bundle', child: Text('Mixed Surprise Bag')),
              ],
              onChanged: (v) => setState(() => _category = v ?? 'bakery'),
            ),
            const SizedBox(height: 10),
            TextFormField(
              controller: _descCtrl,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'What\'s roughly inside?',
                hintText: 'Describe typical items inside this bag...',
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _qtyCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: 'Quantity'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextFormField(
                    controller: _unitCtrl,
                    decoration: const InputDecoration(labelText: 'Unit'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextFormField(
                    controller: _weightCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: 'kg / unit'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            InkWell(
              onTap: _pickDeadline,
              borderRadius: BorderRadius.circular(10),
              child: InputDecorator(
                decoration: const InputDecoration(
                  labelText: 'Collection Deadline *',
                  suffixIcon: Icon(Icons.calendar_today, size: 18),
                ),
                child: Text(fmt.format(_deadline),
                    style: const TextStyle(fontSize: 14)),
              ),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              value: _route,
              decoration:
                  const InputDecoration(labelText: 'How to Share It'),
              items: const [
                DropdownMenuItem(
                  value: 'sale_or_donation',
                  child: Text('Discounted or Free for Charities'),
                ),
                DropdownMenuItem(
                  value: 'sale',
                  child: Text('Discounted Sale Only'),
                ),
                DropdownMenuItem(
                  value: 'donation',
                  child: Text('Free Donation Only'),
                ),
              ],
              onChanged: (v) =>
                  setState(() => _route = v ?? 'sale_or_donation'),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _preValCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Regular Price (₹)'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextFormField(
                    controller: _priceCtrl,
                    enabled: _route != 'donation',
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Deal Price (₹)'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            TextFormField(
              controller: _allergensCtrl,
              decoration: const InputDecoration(
                labelText: 'Allergy Info',
                hintText: 'e.g., Gluten, Dairy, Peanuts',
              ),
            ),
            const SizedBox(height: 10),
            TextFormField(
              controller: _storageCtrl,
              decoration: const InputDecoration(
                labelText: 'How to Store It *',
                hintText: 'e.g., Keep in the fridge and eat today',
              ),
            ),
            const SizedBox(height: 12),
            const MessageBanner(
              type: BannerType.warn,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.shield_outlined, size: 16, color: Color(0xFF5C4200)),
                  SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Food Safety: Deals without storage instructions are held for a quick check, and pickup times can\'t be pushed later once posted.',
                      style: TextStyle(fontSize: 12.5),
                    ),
                  ),
                ],
              ),
            ),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: widget.disabled ? null : _submit,
                style: FilledButton.styleFrom(
                  backgroundColor: p.yellowTag,
                  foregroundColor: p.yellowTagInk,
                  minimumSize: const Size(0, 46),
                ),
                icon: const Icon(Icons.add_circle_outline, size: 18),
                label: const Text('Post Deal'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
