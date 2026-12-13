// The landing key and the optional practice drawer follow the same request.
export const checkout = [
  {
    layer: 'Browser',
    text: 'What stops a second click from placing the same order twice?',
    hint: 'Walk through the time between pressing Enter and receiving the first response.',
    example:
      'I set a pending flag in the form’s submit handler before calling the API. The handler ignores another submit while that flag is set, whether it came from a click or the Enter key. I also send a unique checkout ID so the server can recognize retries after a refresh.',
    followUp: 'How would you test a double click on a slow connection?',
  },
  {
    layer: 'API',
    text: 'What if the order succeeds but the response never arrives?',
    hint: 'Explain how your API would recognize a retry and return the original order.',
    example:
      'I’d retry with the same checkout ID. A unique constraint on the customer and checkout ID lets only one order be created. If the retry finds that order, the API checks that the request matches and returns the original order number.',
    followUp: 'What should happen if the same ID arrives with a different cart?',
  },
  {
    layer: 'App logic',
    text: 'What happens if the price changes during checkout?',
    hint: 'Decide where the price is checked and what the customer sees before paying.',
    example:
      'The server recalculates the total from the catalog when the customer submits the order. If it differs from the amount they saw, I return the updated cart and ask them to confirm the new price. I charge only the amount they confirmed, using the price saved on the order.',
    followUp: 'When would you guarantee a quoted price for a few minutes?',
  },
  {
    layer: 'Database',
    text: 'Two people order the last item. Who gets it?',
    hint: 'Explain how your database keeps both orders from claiming the same stock.',
    example:
      'I’d reserve the item with one database update that decrements stock only when it’s positive. The first successful update reserves it. The other changes zero rows and the customer sees “Sold out.” I put the reservation and order in one transaction so a failed order releases the unit.',
    followUp: 'How would you test both checkouts arriving at the same instant?',
  },
];
