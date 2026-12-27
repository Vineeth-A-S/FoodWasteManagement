import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../utils/labels.dart';
import '../widgets/message_banner.dart';
import '../widgets/server_settings_dialog.dart';
import '../widgets/status_badge.dart';

/// Everyday-friendly Sign In & Sign Up screen matching web/src/features/auth/AuthPage.jsx.
class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  String _mode = 'login';
  String _role = 'consumer';
  final _usernameCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _orgCtrl = TextEditingController();
  final _neighborhoodCtrl = TextEditingController(text: 'JP Nagar 2nd Phase');
  final _addressCtrl = TextEditingController();
  final _radiusCtrl = TextEditingController(text: '3.0');
  final _formKey = GlobalKey<FormState>();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AuthProvider>().fetchDemoAccounts();
    });
  }

  @override
  void dispose() {
    _usernameCtrl.dispose();
    _passwordCtrl.dispose();
    _orgCtrl.dispose();
    _neighborhoodCtrl.dispose();
    _addressCtrl.dispose();
    _radiusCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final auth = context.read<AuthProvider>();
    bool ok;
    if (_mode == 'login') {
      ok = await auth.login(_usernameCtrl.text.trim(), _passwordCtrl.text);
    } else {
      ok = await auth.register({
        'username': _usernameCtrl.text.trim(),
        'password': _passwordCtrl.text,
        'role': _role,
        'organization_name': _orgCtrl.text.trim(),
        'neighborhood': _neighborhoodCtrl.text.trim(),
        'address_private': _addressCtrl.text.trim(),
        'latitude': 12.9063,
        'longitude': 77.5857,
        'service_radius_km': double.tryParse(_radiusCtrl.text) ?? 3.0,
      });
    }
    if (ok && mounted) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = HarvestPalette.of(context);
    final auth = context.watch<AuthProvider>();

    return Scaffold(
      appBar: AppBar(
        title: Text(
          _mode == 'login' ? 'Sign In' : 'Create an Account',
          style: AppTheme.displayFont(size: 19, color: p.text),
        ),
        actions: [
          IconButton(
            tooltip: 'Server connection settings',
            icon: const Icon(Icons.dns_outlined),
            onPressed: () => showServerSettingsDialog(context),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          HarvestCard(
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: FilledButton.icon(
                          onPressed: () => setState(() => _mode = 'login'),
                          style: FilledButton.styleFrom(
                            backgroundColor:
                                _mode == 'login' ? p.primary : p.surfaceAlt,
                            foregroundColor:
                                _mode == 'login' ? Colors.white : p.text,
                          ),
                          icon: const Icon(Icons.key, size: 16),
                          label: const Text('Sign In'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: FilledButton.icon(
                          onPressed: () => setState(() => _mode = 'register'),
                          style: FilledButton.styleFrom(
                            backgroundColor:
                                _mode == 'register' ? p.primary : p.surfaceAlt,
                            foregroundColor:
                                _mode == 'register' ? Colors.white : p.text,
                          ),
                          icon: const Icon(Icons.person_add, size: 16),
                          label: const Text('Sign Up'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  if (auth.error != null)
                    MessageBanner(
                      type: BannerType.error,
                      onDismiss: auth.clearError,
                      child: Text(auth.error!),
                    ),
                  TextFormField(
                    controller: _usernameCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Username',
                      hintText: 'Enter your username',
                    ),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty) ? 'Required' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _passwordCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'Password',
                      hintText: 'Enter your password',
                    ),
                    validator: (v) =>
                        (v == null || v.length < 4) ? 'Enter password' : null,
                  ),
                  if (_mode == 'register') ...[
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      value: _role,
                      decoration: const InputDecoration(
                        labelText: 'How will you use HarvestLoop?',
                      ),
                      items: const [
                        DropdownMenuItem(
                          value: 'consumer',
                          child: Text('Shopper — Find food nearby'),
                        ),
                        DropdownMenuItem(
                          value: 'retailer',
                          child: Text('Local Shop — Post surplus deals'),
                        ),
                        DropdownMenuItem(
                          value: 'household',
                          child: Text('Home — Track fridge & share extras'),
                        ),
                        DropdownMenuItem(
                          value: 'ngo',
                          child: Text('Charity / NGO — Collect donations'),
                        ),
                      ],
                      onChanged: (v) =>
                          setState(() => _role = v ?? 'consumer'),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _orgCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Your Name or Shop Name',
                        hintText: 'e.g., Green Leaf Bakery or Priya Sharma',
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          flex: 2,
                          child: TextFormField(
                            controller: _neighborhoodCtrl,
                            decoration: const InputDecoration(
                              labelText: 'Area / Neighborhood',
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextFormField(
                            controller: _radiusCtrl,
                            keyboardType: const TextInputType.numberWithOptions(
                                decimal: true),
                            decoration: const InputDecoration(
                              labelText: 'Distance (km)',
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _addressCtrl,
                      decoration: const InputDecoration(
                        labelText:
                            'Pickup Address (private until reserved)',
                        hintText: 'Door/Flat number & street',
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: auth.loading ? null : _submit,
                      style: FilledButton.styleFrom(
                        backgroundColor: p.primary,
                        minimumSize: const Size(0, 48),
                      ),
                      child: Text(
                        auth.loading
                            ? 'Signing in...'
                            : _mode == 'login'
                                ? 'Sign In'
                                : 'Create Account',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          HarvestCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Try a Sample Account',
                  style: AppTheme.displayFont(size: 18, color: p.text),
                ),
                const SizedBox(height: 4),
                Text(
                  'Want to look around first? Tap any account below to jump straight in — no sign-up needed.',
                  style: TextStyle(color: p.textMuted, fontSize: 13),
                ),
                const SizedBox(height: 12),
                ...auth.demoAccounts.map((acc) {
                  final active = auth.user?.username == acc.username;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: active ? p.primarySoft : p.surfaceAlt,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: p.border),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Wrap(
                                spacing: 6,
                                runSpacing: 4,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Text(acc.displayName,
                                      style: const TextStyle(
                                          fontWeight: FontWeight.w700)),
                                  StatusBadge(
                                    value: 'active',
                                    label: FriendlyLabels.role(acc.role),
                                  ),
                                  if (acc.verified)
                                    Icon(Icons.verified_user,
                                        size: 14, color: p.success),
                                ],
                              ),
                              const SizedBox(height: 3),
                              Text(
                                '${acc.neighborhood} · Within ${acc.serviceRadiusKm} km',
                                style: TextStyle(
                                    color: p.textMuted, fontSize: 12),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        FilledButton(
                          onPressed: auth.loading
                              ? null
                              : () async {
                                  final ok = await auth.demoLogin(acc.username);
                                  if (ok && mounted) {
                                    Navigator.of(context).pop();
                                  }
                                },
                          style: FilledButton.styleFrom(
                            backgroundColor: p.primary,
                            minimumSize: const Size(0, 38),
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                          ),
                          child: const Text('Continue',
                              style: TextStyle(fontSize: 12.5)),
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
