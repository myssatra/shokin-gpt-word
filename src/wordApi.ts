export async function getSelectedText(): Promise<string> {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();
    selection.load("text"); 
    // Как вытащить Word.Range на 1000 символов до выделенного фрагмента и после
    // afterSelection.load("text");
    context.document.body.load("text")
    await context.sync();
    return selection.text;
  });
}

export async function getThreeRanges() {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();

    // Middle — само выделение
    const middle = selection;  // или selection.getRange(Word.RangeLocation.whole), но selection уже range

    // Before — от начала документа до начала выделения
    const before = context.document.body
      .getRange(Word.RangeLocation.start)  // точка начала body
      .expandTo(selection.getRange(Word.RangeLocation.start));  // расширяем вперёд до начала selection

    // After — от конца выделения до конца документа
    const after = selection
      .getRange(Word.RangeLocation.end)  // точка конца selection
      .expandTo(context.document.body.getRange(Word.RangeLocation.end));  // расширяем вперёд до конца body


    before.load("text"); //
    middle.load("text");
    after.load("text");

    context.document.body.load("text")
    await context.sync();

    const plainTextBefore = before.text; //
    const plainTextMiddle = middle.text;
    const plainTextAfter = after.text;

    console.log('plainTextBefore: ', plainTextBefore, 'plainTextMiddle: ',  plainTextMiddle, 'plainTextAfter: ',  plainTextAfter);
    console.log(before);

    return {
      before,
      middle,
      after,
    };
  });
}

export async function insertTextAtCursor(text: string): Promise<void> {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();
    const range = selection.insertHtml(text, Word.InsertLocation.replace);
    await context.sync();
  });
}

// Пример: получить абзац, в котором сейчас стоит курсор
export async function getLastParagraphBeforeCursor(): Promise<string> {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();
    const paragraph = selection.paragraphs.getFirst();
    paragraph.load("text");
    await context.sync();
    return