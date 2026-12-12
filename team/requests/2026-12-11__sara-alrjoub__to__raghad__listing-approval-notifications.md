# Notify the company when an admin publishes a listing

- **From:** sara-alrjoub
- **To (owner of the file):** raghad
- **Files:** `src/app/features/admin/pages/admin-services-venues/admin-services-venues.page.ts` and its tests.
- **What and why:** Publishing a service, venue, or catering offer currently changes its status without notifying the company. Seller booking notifications use a separate path and already reach their recipients.
- **Exact change wanted:** After a successful status update to `published`, call `NotificationService.notifyCompanyOwner(item.companyId, 'system', 'Listing approved', `Your listing “${item.name}” was published.`, '/seller/services')`. Send one notification for the real transition. Keep the publication successful if notification delivery returns false. Test all three listing types, failed publication, and unchanged status.
- **Blocking?** Yes, for delivering and testing the approval notification end to end.
- **Status:** Open.
