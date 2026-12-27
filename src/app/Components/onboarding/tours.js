// The task tours of "Getting started" (backend lib/onboarding.js has the checklist; its item ids are the
// tour ids). Each step points at a `data-tour` attribute on the real screen; a step whose element isn't on
// the page (a field hidden for this business, a permission) is shown in the middle of the screen instead,
// so a tour never breaks. Keep the words short: what it is and what to do.

const t = (name) => `[data-tour="${name}"]`;

export const TOURS = {
  shell: {
    title: "Your BADE screen",
    steps: [
      { el: t("logo"), title: "Welcome to BADE", text: "This is your business at a glance. Here's a quick look around the screen." },
      { el: t("nav"), title: "Your apps", text: "Products, stores, sales, purchases, accounting and more. You only see the apps your business has and your role allows." },
      { el: t("tenant-switch"), title: "Your businesses", text: "If you work for more than one business, switch between them here." },
      { el: t("search"), title: "Search", text: "Find a product, customer, invoice or page. Press Ctrl+K anywhere to jump to a page." },
      { el: t("getting-started"), title: "Getting started", text: "Your first jobs in BADE, ticked off as you do them. Press \"Show me\" on any job for a short guided tour." },
      { el: t("profile"), title: "You and your settings", text: "Your profile, the business settings and signing out." },
    ],
  },
  "business-details": {
    title: "Add your logo and business details",
    steps: [
      { el: t("settings-logo"), title: "Your logo", text: "Upload your logo. It goes on invoices, receipts, emails and your online store." },
      { el: t("settings-details"), title: "Business details", text: "Your address, phone and email, as customers should see them." },
      { el: t("settings-save"), title: "Save", text: "Save, and every new document uses them." },
    ],
  },
  "invite-team": {
    title: "Invite a team member",
    steps: [
      { el: t("users-add"), title: "Add a person", text: "Add someone by name and email. They get an email to set their password." },
      { el: t("users-list"), title: "Their access", text: "Open a person to choose what they may do: raise invoices, approve purchases, see the accounts… Give each only what their job needs." },
    ],
  },
  "add-product": {
    title: "Add your first product",
    steps: [
      { el: t("product-name"), title: "The product's name", text: "Its full name, as you'd like it on invoices." },
      { el: t("product-vendor"), title: "Its vendor", text: "Who you buy it from. Add vendors first if the list is empty." },
      { el: t("product-kind"), title: "How is it supplied?", text: "Kept in stock, supplied to order by the vendor, or a digital download. (Only with the online store.)" },
      { el: t("product-units"), title: "Cartons and pieces", text: "How many pieces are in a carton, so BADE can sell by carton or by piece." },
      { el: t("product-price"), title: "Buying price", text: "What one carton costs you. Selling prices are set per price list." },
      { el: t("product-save"), title: "Create it", text: "Create the product: it gets a code and a stock row in every warehouse. Many products at once? Use Bulk create on the Products page." },
    ],
  },
  "add-vendor": {
    title: "Add a vendor",
    steps: [
      { el: t("vendor-name"), title: "The vendor's name", text: "The supplier you buy from." },
      { el: t("vendor-contact"), title: "How to reach them", text: "Phone and email: purchase orders and supplier portal messages go here." },
      { el: t("vendor-save"), title: "Save", text: "Save the vendor. You can now give it products and raise purchase orders." },
    ],
  },
  "receive-stock": {
    title: "Raise a purchase order and receive the goods",
    steps: [
      { el: t("vendors-list"), title: "Start from the vendor", text: "Open the vendor you're buying from, then press New Purchase Order: choose the warehouse and add the products and quantities." },
      { title: "Lock, approve, receive", text: "Open the order to lock it and have it approved. When the goods arrive, press Update inventory: the stock goes into the warehouse. All orders are under Purchases." },
    ],
  },
  "add-customer": {
    title: "Add a customer",
    steps: [
      { el: t("crm-new"), title: "A new customer", text: "Their name, phone and address, their price list and credit limit." },
      { el: t("crm-list"), title: "Your customers", text: "Open a customer to see what they buy and owe. Press Read summary to hear a briefing before you call them." },
    ],
  },
  "raise-invoice": {
    title: "Raise your first invoice",
    steps: [
      { el: t("crm-list"), title: "Start from the customer", text: "Open the customer and press Create Invoice: prices come from their price list." },
      { title: "From draft to invoice", text: "Add the products, then approve it with your Operational Code (BADE emailed it to you when you set your password). Approving takes the stock out and adds it to what the customer owes. All invoices are under Sales." },
    ],
  },
  "record-payment": {
    title: "Record a customer's payment",
    steps: [
      { el: t("accounting-ar"), title: "Customer payments", text: "Open Accounts Receivable to record what a customer paid, the bank it went to and the invoice it's for. It clears what they owe and updates the books." },
    ],
  },
  "take-payment": {
    title: "Record your first payment",
    steps: [
      { el: t("crm-list"), title: "Start from the customer", text: "Open the customer who paid and press Register Down Payment: the amount and the bank or cash account it went to." },
      { title: "Confirm it", text: "The payment opens as pending. Press Confirm Payment on it once the money is really in: it clears what the customer owes." },
    ],
  },
  "add-subscription": {
    title: "Set up your first subscription",
    steps: [{ title: "New Subscription", text: "Press New Subscription: choose the customer, what they pay and how often. BADE bills them each time it is due." }],
  },
  "create-event": {
    title: "Create your first event",
    steps: [{ title: "New event", text: "Press New event: its name, date and place, then the tickets. Publish it and share its page." }],
  },
  "open-store": {
    title: "Open your online store",
    steps: [
      { el: t("store-address"), title: "Your store's address", text: "Choose its web address. Shoppers buy there with their phone." },
      { el: t("store-look"), title: "How it looks", text: "Your logo, colour and home page." },
      { el: t("store-save"), title: "Save", text: "Save, then turn on online payments and set your delivery fees in their tabs." },
    ],
  },
  "run-payroll": {
    title: "Run your first payroll",
    steps: [
      { el: t("accounting-Pay-Roll"), title: "Payroll", text: "Create the month's payroll: each person's pay, deductions and pension, the payslips and the journal, in one go." },
    ],
  },
};
