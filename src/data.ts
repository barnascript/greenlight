/**
 * Sample workspace for a made-up payments company, "Kola Pay".
 * Every name, account and result here is invented. Dates are built from
 * today, so the demo always looks like it was checked this morning.
 */
import { addDays, isoDate } from './logic'
import type { CheckResult, Control, DayResult, Framework } from './types'

export const COMPANY = 'Kola Pay'
export const HISTORY_DAYS = 30

const PEOPLE = {
  ama: 'Ama Mensah',
  kwame: 'Kwame Boateng',
  efua: 'Efua Owusu',
  yaw: 'Yaw Asante',
  abena: 'Abena Darko',
  kofi: 'Kofi Adjei',
}

const STAFF = ['ama.mensah', 'kwame.boateng', 'efua.owusu', 'yaw.asante', 'abena.darko', 'kofi.adjei', 'esi.ansah', 'kojo.frimpong'].map(
  (u) => `${u}@kolapay.example`,
)
const AWS = ['kolapay-prod', 'kolapay-staging', 'kolapay-data']
const REPOS = ['payments-api', 'web-dashboard', 'mobile-app', 'infra']
const BUCKETS = ['kp-statements', 'kp-kyc-documents', 'kp-backups', 'kp-public-assets']
const LAPTOPS = ['KP-LT-001', 'KP-LT-002', 'KP-LT-003', 'KP-LT-004', 'KP-LT-005', 'KP-LT-006', 'KP-LT-007', 'KP-LT-008']
const DOMAINS = ['kolapay.example', 'api.kolapay.example', 'status.kolapay.example']

type Fail = Record<string, string>

interface Template {
  id: string
  name: string
  area: string
  system: string
  owner: string
  frequency: Control['frequency']
  fw: [Framework, string][]
  description: string
  fix: string[]
  /** What each item is checked for, in words, when it passes. */
  pass: string
  /** Items that are checked. Empty means no integration is connected. */
  items: string[]
  /** Items that fail today, and why. */
  fails?: Fail
  /** Days in a row it has failed, up to today. */
  streak?: number
  /** Days until the saved evidence expires. */
  expiresIn?: number
}

const TEMPLATES: Template[] = [
  {
    id: 'AC-01', name: 'Every staff account uses 2-step sign-in', area: 'Access', system: 'Google Workspace', owner: PEOPLE.yaw, frequency: 'Hourly',
    fw: [['SOC 2', 'CC6.1'], ['ISO 27001', 'A.5.17'], ['PCI DSS', '8.4.2'], ['Ghana DPA', 's.28']],
    description: 'Each Google Workspace account must have 2-step verification turned on and enforced.',
    fix: ['Open Google Admin, then Security, then 2-Step Verification.', 'Turn on enforcement for the team the user belongs to.', 'Ask the user to enrol a phone or security key before their next sign-in.'],
    pass: '2-step verification is on and enforced', items: STAFF,
    fails: { 'esi.ansah@kolapay.example': '2-step verification is off. Last sign-in was yesterday from Accra.', 'kojo.frimpong@kolapay.example': '2-step verification is allowed but not enforced.' },
    streak: 3,
  },
  {
    id: 'AC-02', name: 'Root user has MFA and no access keys', area: 'Access', system: 'AWS', owner: PEOPLE.kwame, frequency: 'Hourly',
    fw: [['SOC 2', 'CC6.1'], ['ISO 27001', 'A.8.2'], ['PCI DSS', '8.4.1']],
    description: 'The root user in each AWS account must have MFA and must not have access keys.',
    fix: ['Sign in as root, open Security credentials.', 'Delete every access key.', 'Add a hardware MFA device and store it in the safe.'],
    pass: 'Root MFA is on and there are no root access keys', items: AWS,
  },
  {
    id: 'AC-03', name: 'Leavers lose access within 24 hours', area: 'Access', system: 'Okta', owner: PEOPLE.efua, frequency: 'Hourly',
    fw: [['SOC 2', 'CC6.2'], ['ISO 27001', 'A.5.18'], ['PCI DSS', '8.2.6']],
    description: 'When someone leaves in BambooHR, their Okta account must be turned off within 24 hours.',
    fix: ['Open Okta, then Directory, then People.', 'Deactivate the account.', 'Check that the leaver flow in BambooHR is linked to Okta so it happens on its own next time.'],
    pass: 'Turned off within 24 hours of leaving', items: ['Nana Ofori (left 28 Nov)', 'Selorm Agbeko (left 2 Dec)', 'Adjoa Quaye (left 5 Dec)'],
    fails: { 'Adjoa Quaye (left 5 Dec)': 'Left 3 days ago. The Okta account is still active and signed in to the dashboard on 6 Dec.' },
    streak: 2,
  },
  {
    id: 'AC-04', name: 'Access is reviewed every quarter', area: 'Access', system: 'Okta', owner: PEOPLE.abena, frequency: 'Quarterly',
    fw: [['SOC 2', 'CC6.3'], ['ISO 27001', 'A.5.18'], ['PCI DSS', '7.2.4']],
    description: 'Each app owner confirms who should still have access, every quarter.',
    fix: ['Start the access review in Okta.', 'Ask each app owner to confirm or remove each person.', 'Upload the signed review as evidence.'],
    pass: 'Review signed off this quarter', items: ['AWS', 'GitHub', 'Paystack dashboard'], expiresIn: 9,
  },
  {
    id: 'AC-05', name: 'No shared admin accounts', area: 'Access', system: 'Google Workspace', owner: PEOPLE.yaw, frequency: 'Daily',
    fw: [['SOC 2', 'CC6.1'], ['ISO 27001', 'A.5.16']],
    description: 'Every admin account belongs to one named person.',
    fix: ['Move the admin role to named accounts.', 'Delete or suspend the shared account.'],
    pass: 'Belongs to one named person', items: ['admin@kolapay.example', 'it@kolapay.example'],
  },
  {
    id: 'AC-06', name: 'Single sign-on is required for GitHub', area: 'Access', system: 'GitHub', owner: PEOPLE.kwame, frequency: 'Daily',
    fw: [['SOC 2', 'CC6.1'], ['ISO 27001', 'A.8.5']],
    description: 'Members can only reach the GitHub organisation through Okta.',
    fix: ['Open the GitHub organisation settings, then Authentication security.', 'Tick "Require SAML SSO".'],
    pass: 'SAML single sign-on is required', items: ['kolapay'],
  },
  {
    id: 'AC-07', name: 'Unused accounts are turned off after 90 days', area: 'Access', system: 'Okta', owner: PEOPLE.yaw, frequency: 'Daily',
    fw: [['SOC 2', 'CC6.2'], ['PCI DSS', '8.2.6']],
    description: 'Accounts with no sign-in for 90 days are suspended.',
    fix: ['Suspend the account in Okta.', 'Ask the manager if the person still needs it.'],
    pass: 'Signed in within the last 90 days', items: STAFF.slice(0, 6),
  },
  {
    id: 'AC-08', name: 'Production database is not open to the internet', area: 'Network', system: 'AWS', owner: PEOPLE.kwame, frequency: 'Hourly',
    fw: [['SOC 2', 'CC6.6'], ['ISO 27001', 'A.8.20'], ['PCI DSS', '1.3.1']],
    description: 'No security group lets traffic from 0.0.0.0/0 reach a database port.',
    fix: ['Open the security group in the AWS console.', 'Remove the 0.0.0.0/0 rule on port 5432.', 'Allow only the app subnet.'],
    pass: 'No inbound rule from the internet', items: ['sg-db-prod', 'sg-db-replica', 'sg-db-staging'],
    fails: { 'sg-db-staging': 'Port 5432 is open to 0.0.0.0/0. Added 4 days ago by kwame.boateng.' },
    streak: 4,
  },
  {
    id: 'CM-01', name: 'Main branch is protected', area: 'Change management', system: 'GitHub', owner: PEOPLE.kwame, frequency: 'Hourly',
    fw: [['SOC 2', 'CC8.1'], ['ISO 27001', 'A.8.32'], ['PCI DSS', '6.5.1']],
    description: 'Nobody can push to main without a pull request.',
    fix: ['Open the repository settings, then Branches.', 'Add a rule for main that requires a pull request.'],
    pass: 'Branch protection is on for main', items: REPOS,
  },
  {
    id: 'CM-02', name: 'Every change is reviewed by another engineer', area: 'Change management', system: 'GitHub', owner: PEOPLE.kwame, frequency: 'Daily',
    fw: [['SOC 2', 'CC8.1'], ['ISO 27001', 'A.8.32'], ['PCI DSS', '6.2.3']],
    description: 'Each pull request merged to main has at least one approval from someone other than the author.',
    fix: ['Require 1 approving review in the branch rule.', 'Turn on "Dismiss stale approvals".', 'Write a short note on the merged pull request explaining why it had no review.'],
    pass: 'All merged pull requests had an approval', items: REPOS,
    fails: { 'mobile-app': 'Pull request #418 was merged by its author with no review on 7 Dec.' },
    streak: 1,
  },
  {
    id: 'CM-03', name: 'Secret scanning is on', area: 'Change management', system: 'GitHub', owner: PEOPLE.ama, frequency: 'Daily',
    fw: [['SOC 2', 'CC6.1'], ['ISO 27001', 'A.8.28']],
    description: 'GitHub scans every repository for keys and passwords pushed by mistake.',
    fix: ['Open Code security, then turn on secret scanning and push protection.'],
    pass: 'Secret scanning and push protection are on', items: REPOS,
  },
  {
    id: 'CM-04', name: 'Critical dependency alerts fixed within 30 days', area: 'Change management', system: 'GitHub', owner: PEOPLE.kwame, frequency: 'Daily',
    fw: [['SOC 2', 'CC7.1'], ['ISO 27001', 'A.8.8'], ['PCI DSS', '6.3.3']],
    description: 'No critical Dependabot alert stays open for more than 30 days.',
    fix: ['Merge the Dependabot pull request, or upgrade the package by hand.', 'If it cannot be fixed yet, record the risk and a date.'],
    pass: 'No critical alert older than 30 days', items: REPOS,
    fails: { 'web-dashboard': 'A critical alert in an image library has been open for 41 days.', 'infra': 'A critical alert in a YAML parser has been open for 33 days.' },
    streak: 11,
  },
  {
    id: 'CM-05', name: 'Infrastructure changes go through code', area: 'Change management', system: 'AWS', owner: PEOPLE.kwame, frequency: 'Daily',
    fw: [['SOC 2', 'CC8.1'], ['ISO 27001', 'A.8.9']],
    description: 'Changes in production come from Terraform, not from clicks in the console.',
    fix: ['Find the console change in CloudTrail.', 'Copy it into Terraform and apply it from a pull request.'],
    pass: 'No console changes in production', items: ['kolapay-prod'],
  },
  {
    id: 'DP-01', name: 'Storage buckets are encrypted', area: 'Data protection', system: 'AWS', owner: PEOPLE.ama, frequency: 'Daily',
    fw: [['SOC 2', 'CC6.7'], ['ISO 27001', 'A.8.24'], ['PCI DSS', '3.5.1'], ['Ghana DPA', 's.28']],
    description: 'Every S3 bucket encrypts data at rest.',
    fix: ['Turn on default encryption with a KMS key.'],
    pass: 'Default encryption is on', items: BUCKETS,
  },
  {
    id: 'DP-02', name: 'No storage bucket is public', area: 'Data protection', system: 'AWS', owner: PEOPLE.ama, frequency: 'Hourly',
    fw: [['SOC 2', 'CC6.1'], ['ISO 27001', 'A.8.3'], ['GDPR', 'Art. 32'], ['Ghana DPA', 's.28']],
    description: 'Buckets with customer data block all public access.',
    fix: ['Turn on "Block all public access" for the bucket.', 'Serve public files through the CDN instead.'],
    pass: 'Public access is blocked', items: BUCKETS.slice(0, 3),
  },
  {
    id: 'DP-03', name: 'Database backups run every day', area: 'Data protection', system: 'AWS', owner: PEOPLE.kwame, frequency: 'Daily',
    fw: [['SOC 2', 'A1.2'], ['ISO 27001', 'A.8.13']],
    description: 'Each production database has a backup from the last 24 hours.',
    fix: ['Check the backup window in RDS.', 'Start a manual snapshot, then find out why the scheduled one did not run.'],
    pass: 'A backup finished in the last 24 hours', items: ['payments-db', 'ledger-db'],
  },
  {
    id: 'DP-04', name: 'A backup is restored and tested every quarter', area: 'Data protection', system: 'AWS', owner: PEOPLE.kwame, frequency: 'Quarterly',
    fw: [['SOC 2', 'A1.3'], ['ISO 27001', 'A.8.13']],
    description: 'Someone restores a backup to a test server and checks that the data is there.',
    fix: ['Restore the newest snapshot to a test instance.', 'Run the row-count script and save the output as evidence.'],
    pass: 'Restore test done this quarter', items: ['payments-db'], expiresIn: 12,
  },
  {
    id: 'DP-05', name: 'Public sites use TLS 1.2 or newer', area: 'Data protection', system: 'Cloudflare', owner: PEOPLE.ama, frequency: 'Daily',
    fw: [['SOC 2', 'CC6.7'], ['PCI DSS', '4.2.1'], ['GDPR', 'Art. 32']],
    description: 'Old TLS versions are turned off on every public domain.',
    fix: ['In Cloudflare, open SSL/TLS, then Edge Certificates.', 'Set the minimum TLS version to 1.2.'],
    pass: 'Minimum TLS version is 1.2', items: DOMAINS,
    fails: { 'status.kolapay.example': 'Minimum TLS version is 1.0.' },
    streak: 6,
  },
  {
    id: 'DP-06', name: 'Customer data stays in approved regions', area: 'Data protection', system: 'AWS', owner: PEOPLE.abena, frequency: 'Daily',
    fw: [['GDPR', 'Art. 44'], ['Ghana DPA', 's.18']],
    description: 'Customer data is only stored in the regions listed in the privacy notice.',
    fix: ['Move the resource to an approved region.', 'Update the data map if a new region is needed.'],
    pass: 'Stored in an approved region', items: ['payments-db', 'kp-statements', 'kp-kyc-documents'],
  },
  {
    id: 'DP-07', name: 'Deletion requests done within 30 days', area: 'Privacy', system: 'Jira', owner: PEOPLE.abena, frequency: 'Daily',
    fw: [['GDPR', 'Art. 17'], ['Ghana DPA', 's.33']],
    description: 'When a customer asks us to delete their data, we do it within 30 days.',
    fix: ['Run the deletion script for the customer ID in the ticket.', 'Reply to the customer and close the ticket.'],
    pass: 'Closed within 30 days', items: ['PRIV-112', 'PRIV-117', 'PRIV-120'],
  },
  {
    id: 'LG-01', name: 'Audit logging is on in every account', area: 'Logging', system: 'AWS', owner: PEOPLE.ama, frequency: 'Hourly',
    fw: [['SOC 2', 'CC7.2'], ['ISO 27001', 'A.8.15'], ['PCI DSS', '10.2.1']],
    description: 'CloudTrail records every API call in every account and region.',
    fix: ['Turn on the organisation trail for all regions.'],
    pass: 'An all-region trail is on', items: AWS,
  },
  {
    id: 'LG-02', name: 'Logs are kept for at least 12 months', area: 'Logging', system: 'AWS', owner: PEOPLE.ama, frequency: 'Daily',
    fw: [['ISO 27001', 'A.8.15'], ['PCI DSS', '10.5.1']],
    description: 'Audit logs are kept for 12 months or more.',
    fix: ['Set the bucket lifecycle rule to keep logs for 400 days.'],
    pass: 'Retention is 12 months or more', items: ['kp-cloudtrail-logs'],
  },
  {
    id: 'LG-03', name: 'Card numbers never appear in app logs', area: 'Payments', system: 'AWS', owner: PEOPLE.kofi, frequency: 'Daily',
    fw: [['PCI DSS', '3.3.1']],
    description: 'A daily scan looks for card numbers in application logs.',
    fix: ['Mask the field in the logger.', 'Delete the affected log lines and record the incident.'],
    pass: 'No card numbers found', items: ['payments-api logs', 'web-dashboard logs'],
  },
  {
    id: 'EP-01', name: 'Laptops have disk encryption', area: 'Devices', system: 'Intune', owner: PEOPLE.yaw, frequency: 'Daily',
    fw: [['SOC 2', 'CC6.7'], ['ISO 27001', 'A.8.1'], ['Ghana DPA', 's.28']],
    description: 'Every company laptop has FileVault or BitLocker turned on.',
    fix: ['Push the encryption policy from Intune.', 'Ask the user to restart the laptop.'],
    pass: 'Disk encryption is on', items: LAPTOPS,
  },
  {
    id: 'EP-02', name: 'Laptops have the latest OS updates', area: 'Devices', system: 'Intune', owner: PEOPLE.yaw, frequency: 'Daily',
    fw: [['SOC 2', 'CC7.1'], ['ISO 27001', 'A.8.8']],
    description: 'Laptops are no more than 30 days behind on security updates.',
    fix: ['Ask the user to install updates and restart.', 'If the laptop is too old, plan a replacement.'],
    pass: 'Up to date', items: LAPTOPS,
    fails: { 'KP-LT-004': 'Missing security updates from 44 days ago.', 'KP-LT-007': 'Not seen by Intune for 19 days.' },
    streak: 8,
  },
  {
    id: 'EP-03', name: 'Screens lock after 5 minutes', area: 'Devices', system: 'Intune', owner: PEOPLE.yaw, frequency: 'Daily',
    fw: [['ISO 27001', 'A.8.1'], ['PCI DSS', '8.2.8']],
    description: 'Laptops lock after 5 minutes of no use.',
    fix: ['Assign the screen lock policy to the device group.'],
    pass: 'Locks after 5 minutes', items: LAPTOPS,
  },
  {
    id: 'HR-01', name: 'New staff sign the security policy', area: 'People', system: 'BambooHR', owner: PEOPLE.efua, frequency: 'Daily',
    fw: [['SOC 2', 'CC1.4'], ['ISO 27001', 'A.6.2']],
    description: 'Everyone signs the security policy in their first week.',
    fix: ['Send the policy for e-signature from BambooHR.'],
    pass: 'Signed in the first week', items: ['Esi Ansah', 'Kojo Frimpong'],
  },
  {
    id: 'HR-02', name: 'Security training done every year', area: 'People', system: 'BambooHR', owner: PEOPLE.efua, frequency: 'Yearly',
    fw: [['SOC 2', 'CC2.2'], ['ISO 27001', 'A.6.3'], ['PCI DSS', '12.6.1']],
    description: 'Every staff member finishes security awareness training once a year.',
    fix: ['Assign the yearly course to everyone.', 'Upload the completion report as evidence.'],
    pass: 'Training completion report on file', items: ['All staff'], expiresIn: -3,
  },
  {
    id: 'HR-03', name: 'Background checks before the start date', area: 'People', system: 'BambooHR', owner: PEOPLE.efua, frequency: 'Daily',
    fw: [['SOC 2', 'CC1.4'], ['ISO 27001', 'A.6.1'], ['PCI DSS', '12.7.1']],
    description: 'Each new hire has a finished background check before day one.',
    fix: ['Upload the background check result to the employee record.'],
    pass: 'Check finished before the start date', items: ['Esi Ansah', 'Kojo Frimpong'],
  },
  {
    id: 'VM-01', name: 'Key suppliers are reviewed every year', area: 'Suppliers', system: 'Jira', owner: PEOPLE.abena, frequency: 'Yearly',
    fw: [['SOC 2', 'CC9.2'], ['ISO 27001', 'A.5.19'], ['GDPR', 'Art. 28']],
    description: 'Each supplier that handles customer data has a review from the last 12 months.',
    fix: ['Send the supplier questionnaire.', 'Record the review in the supplier register.'],
    pass: 'Reviewed in the last 12 months', items: ['Paystack', 'AWS', 'Smile ID', 'Hubtel'],
  },
  {
    id: 'VM-02', name: 'Supplier SOC 2 reports are current', area: 'Suppliers', system: 'Jira', owner: PEOPLE.abena, frequency: 'Yearly',
    fw: [['SOC 2', 'CC9.2'], ['ISO 27001', 'A.5.22']],
    description: 'We hold a SOC 2 report from the last 12 months for each critical supplier.',
    fix: ['Ask the supplier for their newest report or bridge letter.', 'Upload it to the supplier record.'],
    pass: 'Report on file', items: ['Paystack', 'AWS'], expiresIn: 5,
  },
  {
    id: 'PY-01', name: 'Chargebacks answered within 7 days', area: 'Payments', system: 'Paystack', owner: PEOPLE.kofi, frequency: 'Daily',
    fw: [['PCI DSS', '12.10.1']],
    description: 'Each dispute gets a response before the deadline.',
    fix: ['Upload the delivery proof for the dispute in the Paystack dashboard.'],
    pass: 'Answered within 7 days', items: ['DSP-3381', 'DSP-3390', 'DSP-3402'],
    fails: { 'DSP-3402': 'Opened 8 days ago. No response yet. Paystack will close it in our customer’s favour in 2 days.' },
    streak: 1,
  },
  {
    id: 'PY-02', name: 'Payment dashboard users have 2-step sign-in', area: 'Payments', system: 'Paystack', owner: PEOPLE.kofi, frequency: 'Daily',
    fw: [['PCI DSS', '8.4.2'], ['SOC 2', 'CC6.1']],
    description: 'Everyone who can see the Paystack dashboard signs in with a second step.',
    fix: ['Ask the user to set up 2FA under Account settings.'],
    pass: '2FA is on', items: ['kofi.adjei@kolapay.example', 'abena.darko@kolapay.example', 'yaw.asante@kolapay.example'],
  },
  {
    id: 'IR-01', name: 'Incidents close with a written review', area: 'Incidents', system: 'Jira', owner: PEOPLE.ama, frequency: 'Daily',
    fw: [['SOC 2', 'CC7.4'], ['ISO 27001', 'A.5.27'], ['Ghana DPA', 's.31']],
    description: 'Each security incident has a written review before it is closed.',
    fix: ['Write the review in the incident ticket: what happened, impact, fix, follow-ups.'],
    pass: 'Review written before closing', items: ['SEC-41', 'SEC-44'],
  },
  {
    id: 'IR-02', name: 'Incident plan is tested every year', area: 'Incidents', system: 'Manual', owner: PEOPLE.ama, frequency: 'Yearly',
    fw: [['SOC 2', 'CC7.5'], ['ISO 27001', 'A.5.24'], ['PCI DSS', '12.10.2']],
    description: 'The team runs a practice incident once a year.',
    fix: ['Book a 1-hour practice session.', 'Upload the notes as evidence.'],
    pass: '', items: [],
  },
  {
    id: 'IR-03', name: 'Security alerts reach an owner', area: 'Incidents', system: 'Manual', owner: PEOPLE.ama, frequency: 'Daily',
    fw: [['SOC 2', 'CC7.3'], ['ISO 27001', 'A.5.25']],
    description: 'Every high alert from the firewall and cloud tools is sent to an on-call person.',
    fix: ['Connect the alert source.', 'Pick an on-call rota.'],
    pass: '', items: [],
  },
]

/** Small seeded random number generator, so the sample data is the same on every load. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seedFrom(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

function history(t: Template): DayResult[] {
  if (t.items.length === 0) return Array<DayResult>(HISTORY_DAYS).fill('none')
  const rand = mulberry32(seedFrom(t.id))
  // Failing items, or evidence that has already expired, make the last days fail.
  const expiredFor = t.expiresIn !== undefined && t.expiresIn < 0 ? -t.expiresIn : 0
  const streak = t.fails ? Math.max(1, t.streak ?? 1) : expiredFor
  return Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const daysAgo = HISTORY_DAYS - 1 - i
    if (daysAgo < streak) return 'fail'
    // The day before a streak started, the control was passing.
    if (daysAgo === streak) return 'pass'
    return rand() < 0.05 ? 'fail' : 'pass'
  })
}

export function buildControls(today: Date): Control[] {
  return TEMPLATES.map((t) => {
    const results: CheckResult[] = t.items.map((item) => {
      const why = t.fails?.[item]
      return { resource: item, passed: !why, detail: why ?? `${t.pass}.` }
    })
    const automated = t.frequency === 'Hourly' || t.frequency === 'Daily'
    const collected = automated ? today : addDays(today, (t.expiresIn ?? 90) - (t.frequency === 'Quarterly' ? 92 : 365))
    const expires = addDays(today, t.expiresIn ?? 90)
    const evidence =
      results.length === 0
        ? null
        : {
            fileName: `${t.id.toLowerCase()}-${isoDate(collected)}.json`,
            collectedAt: isoDate(collected),
            expiresAt: isoDate(expires),
            content: JSON.stringify(
              { control: t.id, system: t.system, collectedAt: isoDate(collected), results: results.map(({ resource, passed }) => ({ resource, passed })) },
              null,
              2,
            ),
          }
    return {
      id: t.id,
      name: t.name,
      area: t.area,
      description: t.description,
      system: t.system,
      owner: t.owner,
      frequency: t.frequency,
      frameworks: t.fw.map(([framework, ref]) => ({ framework, ref })),
      results,
      history: history(t),
      evidence,
      fix: t.fix,
    }
  })
}
