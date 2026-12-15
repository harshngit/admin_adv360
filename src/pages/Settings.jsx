import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Save } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import FormField from '../components/ui/FormField';
import Button from '../components/ui/Button';
import { saveSettings } from '../store/slices/settingsSlice';
import { addToast } from '../store/slices/uiSlice';

const SECTIONS = [
  {
    title: 'Messages',
    description: 'Shown on emails and SMS sent to users.',
    fields: [
      { key: 'supportEmail', label: 'Support email', type: 'email', required: true },
      { key: 'emailSenderName', label: 'Email sender name', required: true },
      { key: 'smsSenderId', label: 'SMS sender ID (DLT)', required: true },
    ],
  },
  {
    title: 'Operations',
    description: 'Targets used for alerts and escalation.',
    fields: [
      { key: 'verificationSlaHours', label: 'Verification target (hours)', type: 'number' },
      { key: 'sosEscalationMinutes', label: 'Escalate Category A SOS after (minutes)', type: 'number' },
      { key: 'launchBarCouncils', label: 'Bar Councils at launch', type: 'select', options: ['Maharashtra & Goa', 'All of India'] },
    ],
  },
  {
    title: 'Premium pricing',
    description: 'Monthly price is still to be confirmed.',
    fields: [
      { key: 'premiumYearly', label: 'Yearly price (₹)', type: 'number' },
      { key: 'premiumMonthly', label: 'Monthly price (₹)', type: 'number', placeholder: 'To be decided' },
    ],
  },
  {
    title: 'Compliance',
    description: 'Required under the DPDP Act 2023 and shown in the app.',
    fields: [
      { key: 'grievanceOfficer', label: 'Grievance officer name' },
      { key: 'grievanceEmail', label: 'Grievance officer email', type: 'email' },
      { key: 'dataRegion', label: 'Data region', type: 'select', options: ['AWS Mumbai (ap-south-1)', 'India VPS'] },
    ],
  },
];

export default function Settings() {
  const dispatch = useDispatch();
  const settings = useSelector((s) => s.settings);
  const [form, setForm] = useState(settings);

  const save = (e) => {
    e.preventDefault();
    dispatch(saveSettings(form));
    dispatch(addToast({ message: 'Settings saved' }));
  };

  return (
    <form onSubmit={save}>
      <PageHeader
        title="Settings"
        subtitle="Console-wide configuration. Only Super Admins can change these."
        actions={<Button type="submit" icon={Save}>Save changes</Button>}
      />
      <div className="space-y-6">
        {SECTIONS.map((sec) => (
          <section
            key={sec.title}
            className="grid gap-6 rounded-2xl border border-card-edge bg-surface p-6 shadow-card lg:grid-cols-3"
          >
            <div>
              <h2 className="text-sm font-semibold text-ink">{sec.title}</h2>
              <p className="mt-1 text-sm text-ink-3">{sec.description}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
              {sec.fields.map((f) => (
                <FormField
                  key={f.key}
                  field={f}
                  value={form[f.key]}
                  onChange={(v) => setForm((p) => ({ ...p, [f.key]: v }))}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </form>
  );
}
