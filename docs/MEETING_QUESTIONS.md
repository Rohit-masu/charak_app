# Questions for the client meeting (28 Dec 2026)

Each question has an example, so it can be explained easily. Note the answer next to it, then copy the decisions into `DECISIONS.md` and the ASM table in `HANDOFF.md`.

## A. Trying the app

1. **Who will try the app first?**
   Example: "Give us 2–3 MRs and 1 Team Leader with names and mobile numbers. We make their logins, they use the app in the field for a week, and tell us what is hard."

2. **After the trial, will you pay for a server?**
   Example: "The trial runs free, but it is slow to open after a break and has small limits. For daily use a server costs about ₹400–600 a month, with daily backups."

3. **Can the app run on `app.ayurvedacharak.com`? Who has the domain login?**
   Example: "The website is ayurvedacharak.com. The app would be app.ayurvedacharak.com. For that we need one setting in the domain account (GoDaddy, Hostinger or wherever it was bought)."

## B. Invoices and GST

4. **Which bank account and UPI ID should be printed on invoices?**
   Example: "The invoice can print: bank name, account number, IFSC and a UPI ID such as charak@upi. Your MSME certificate shows an AU Small Finance Bank account. Is that the one for payments?"

5. **HSN code of each product (ask your CA).**
   Example: "HSN is the tax code of a product, printed on every GST invoice. Your supplier Blair Remedies bills Ayurvedic medicines under 3004 at 5% GST. Is Rati Shakti Capsule also 3004? And Oil and Majun?"

6. **GST rate of each product.**
   Example: "Is it 5% on all four? If Oil is 18% (as a cosmetic), the invoice must show that."

7. **Is the price to doctor before GST?**
   Example: "If the Capsule price to doctor is ₹1,250, the app adds 5% GST, so the doctor pays ₹1,312.50. Or is ₹1,250 the final price with GST inside?" (ASM-22)

8. **Is the invoice number style fine?**
   Example: "Invoices are numbered CA/2026-27/0001, CA/2026-27/0002 … and start again from 0001 every April. Is 'CA' fine, or another prefix?"

9. **What should be written at the bottom of the invoice?**
   Example: "Blair Remedies writes: 'Goods once sold will not be taken back. Disputes subject to Ambala jurisdiction. 24% interest after the due date.' What do you want: Delhi jurisdiction? Any interest?"

10. **Who signs invoices?**
    Example: "The invoice says 'For Vinita Sharma (Charak Ayurveda), Authorised signatory'. Is that right, or does someone else sign?"

## C. Orders and stock

11. **Is the price the same for every doctor?**
    Example: "Does Dr Sharma pay ₹1,250 for a Capsule and Dr Gupta also ₹1,250? Or do some doctors get a special price or discount?"

12. **Are there free packs or schemes?**
    Example: "Buy 10 Capsules, get 1 free? If yes, the invoice and the stock must show the free pack."

13. **When should stock go down?**
    Example: "Now the stock goes down when the office marks the order dispatched, not when the MR takes the order. Is that right?" (ASM-23)

14. **Who can cancel an order?**
    Example: "Now: the MR can cancel only before the office confirms; the office can cancel until dispatch; nobody can cancel after a payment is recorded. Fine?" (ASM-24)

15. **What if a doctor pays more than the bill?**
    Example: "The bill is ₹5,000 and the doctor pays ₹6,000. Now the app refuses it. Should the extra ₹1,000 be kept as an advance for the next order?" (ASM-25)

16. **Do doctors return packs?**
    Example: "A doctor sends back 2 Capsules near expiry. Do you give money back or a credit? Then we need a credit note, and the stock must come back."

17. **Do doctors get credit days?**
    Example: "Does a doctor pay within 30 days of delivery? Then the app can show a list of bills past 30 days, for follow-up."

## D. Field team

18. **Should a Team Leader see rupee amounts?**
    Example: "Sunita (TL) now sees that Ravi took 3 orders with 12 packs, but not the ₹ value. Should she see the value too?" (ASM-26)

19. **Is attendance with location enough?**
    Example: "Now the MR taps 'Start my day' and the app saves the time and location. Do you also want a selfie, or a check that they are in their city?" (ASM-27)

20. **Who sets targets?**
    Example: "Now only Admin sets 'Ravi: 80 visits and ₹2 lakh sales in January'. Should Team Leaders also set targets for their MRs?" (ASM-28)

21. **Expenses and leave: now or later?**
    Example: "Should an MR enter travel (TA/DA) with a bill photo for Admin to approve? Apply for leave in the app?"

22. **Delivery: who delivers the packs?**
    Example: "Does the MR always deliver, or a courier, or a delivery boy? A delivery boy login can come later."

## E. Website

23. **Real prices of the combo offers.**
    Example: "The website shows 'Capsule + Powder for ₹6,299'. That is a demo price. What are the real combo prices?"

24. **Ingredients and directions for Oil and Majun.**
    Example: "For Capsule we show ten ingredients and 'take 1 capsule twice a day'. Please send a clear photo of the back label of Oil and Majun."

25. **Rules for the Terms, Shipping and Returns pages.**
    Example questions for the client:
    - "If a customer gets a broken jar, can they return it? Within 7 days?"
    - "How is money returned: UPI, within how many days?"
    - "Delivery charge: free above ₹999? Delivery in 3–7 days? All of India?"
    - "Payment: cash on delivery, UPI, or both?"
    - "Can a customer cancel after ordering? Until dispatch?"
    - "Who handles complaints? (Name, email, phone. The law asks for a grievance officer on the website.)"
    - "Disputes under Delhi courts?"

26. **How long are enquiry chats kept?**
    Example: "The privacy policy says WhatsApp enquiries are kept for at most 12 months, then deleted. Is 12 months fine? After your OK we remove the 'Draft' label."

27. **Herbal food or Ayurvedic medicine?**
    Example: "The Jeevak certificate says 'herbal food products', but the website says 'Ayurvedic proprietary medicines'. Which one is on your licence? The website must use the same words, or it can create legal trouble."

28. **Show "Staff login" on the website?**
    Example: "A small 'Staff login' link at the bottom of the website, so MRs can open the app from there. Yes or no?"

## F. After the meeting

- Make logins for the people from question 1.
- Fill in the answers in the app (Invoice settings, Products) and on the website.
- Decide the order of the missing features (returns, expenses, alerts, and so on).
