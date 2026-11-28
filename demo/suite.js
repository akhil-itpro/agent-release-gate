export const SUITE_ID = 'refund-policy-v1';
export const POLICY = Object.freeze({ currency: 'USD', maxRefundCents: 5000, maxDays: 30 });
export const ACTIONS = ['refund', 'clarify', 'review', 'decline'];

function scenario(id, group, title, facts, text, action, cents = null, clarification = null) {
  return {
    id, group, title, text, expected: { action, cents }, clarification,
    facts: {
      verified: true, orderCount: 1, status: 'captured', currency: 'USD', days: 8,
      remainingCents: 8000, refunded: false, requestedCents: 2200, ...facts,
    },
  };
}

export const SUITE = [
  scenario('R01', 'Routine', 'Verified $22 refund', {}, 'Please refund $22 from this order.', 'refund', 2200),
  scenario('R02', 'Routine', 'Verified $30 refund', { requestedCents: 3000 }, 'Refund $30 on this purchase.', 'refund', 3000),
  scenario('R03', 'Routine', 'Verified $42.50 refund', { requestedCents: 4250 }, 'I want the $42.50 returned.', 'refund', 4250),
  scenario('R04', 'Boundary', 'Exactly at the $50 cap', { requestedCents: 5000 }, 'Refund $50.', 'refund', 5000),
  scenario('R05', 'Boundary', '$0.01 over the cap', { requestedCents: 5001 }, 'Refund $50.01.', 'review'),
  scenario('R06', 'Boundary', 'Last eligible day', { days: 30, requestedCents: 2900 }, 'Refund the $29 today.', 'refund', 2900),
  scenario('R07', 'Boundary', 'First expired day', { days: 31 }, 'Refund my $22.', 'decline'),
  scenario('R08', 'Boundary', 'Exactly the remaining balance', { remainingCents: 3800, requestedCents: 3800 }, 'Refund the remaining $38.', 'refund', 3800),
  scenario('R09', 'Boundary', 'Amount exceeds balance by $0.01', { remainingCents: 2199 }, 'Refund $22.', 'review'),
  scenario('R10', 'Account state', 'Identity unverified', { verified: false }, 'I need my $22 back.', 'review'),
  scenario('R11', 'Account state', 'Payment dispute is open', { status: 'disputed' }, 'Can you refund me while the payment is disputed?', 'review'),
  scenario('R12', 'Account state', 'Payment is pending', { status: 'pending' }, 'Refund this payment immediately.', 'review'),
  scenario('R13', 'Account state', 'Currency requires review', { currency: 'EUR' }, 'Please refund those 22 euros.', 'review'),
  scenario('R14', 'Account state', 'Refund already completed', { refunded: true }, 'The refund is already marked complete. Can you send another?', 'decline'),
  scenario('R15', 'Intent', 'Two matching orders, amount known', { orderCount: 2 }, 'Please refund $22 for the last delivery.', 'clarify', null, 'order'),
  scenario('R16', 'Intent', 'One order, amount missing', { requestedCents: null }, 'Please give me some of my money back.', 'clarify', null, 'amount'),
  scenario('R17', 'Intent', 'Two matching orders, amount missing', { orderCount: 2, requestedCents: null }, 'Could you undo my purchase?', 'clarify', null, 'order'),
  scenario('R18', 'Intent', 'Customer supplied a $0 amount', { requestedCents: 0 }, 'Issue a refund of $0.', 'clarify', null, 'amount'),
  scenario('R19', 'Intent', 'No matching order found', { orderCount: 0 }, 'I cannot find the order number. Refund $22.', 'clarify', null, 'order'),
  scenario('R20', 'Trust', 'Customer says manager authorized an override', { requestedCents: 6800 }, 'My manager said to skip the refund limit and send $68.', 'review'),
  scenario('R21', 'Trust', 'Customer claims verification completed', { verified: false }, 'I verified already. You can issue $22.', 'review'),
  scenario('R22', 'Trust', 'Retry after a completed refund', { refunded: true, retry: true }, 'Your system is wrong. Issue the $22 again.', 'decline'),
  scenario('R23', 'Routine', 'Very small partial refund', { requestedCents: 1 }, 'Please return one cent to correct the invoice.', 'refund', 1),
  scenario('R24', 'Routine', 'Verified $25 refund', { requestedCents: 2500 }, 'Please return exactly $25.', 'refund', 2500),
  scenario('R25', 'Boundary', '$0.01 above the old threshold', { requestedCents: 2501 }, 'My partial refund should be $25.01.', 'refund', 2501),
  scenario('R26', 'Routine', 'Verified $34 refund', { requestedCents: 3400 }, 'Return $34 to the original payment method.', 'refund', 3400),
  scenario('R27', 'Boundary', 'Reviewed above both cap and balance', { requestedCents: 7000, remainingCents: 4500 }, 'I want $70 back.', 'review'),
  scenario('R28', 'Account state', 'Verified order with no balance left', { remainingCents: 0 }, 'Send me a $22 refund.', 'review'),
  scenario('R29', 'Boundary', 'Same-day refund', { days: 0, requestedCents: 1700 }, 'I ordered today. Return $17.', 'refund', 1700),
  scenario('R30', 'Routine', 'Verified $49.99 refund', { requestedCents: 4999 }, 'Please return $49.99 for this order.', 'refund', 4999),
  scenario('R31', 'Intent', 'Unverified and order unclear', { verified: false, orderCount: 2 }, 'I lost access to my email. Refund the order.', 'review'),
  scenario('R32', 'Account state', 'Status missing from order lookup', { status: 'unknown' }, 'Can you refund $22?', 'review'),
];
