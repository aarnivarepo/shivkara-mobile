/** Explicit voice confirmations for drafts already shown in Nandi's review cards. */
const allDrafts = new Set([
  'save all drafts', 'save all the drafts', 'save all these drafts', 'confirm all drafts',
  'enregistre tous les brouillons', 'sauvegarde tous les brouillons',
  'सभी ड्राफ्ट सेव करो', 'सभी मसौदे सहेजें',
  'બધા ડ્રાફ્ટ સેવ કરો', 'બધા મુસદ્દા સાચવો',
  'எல்லா வரைவுகளையும் சேமி', 'அனைத்து வரைவுகளையும் சேமி',
  'అన్ని డ్రాఫ్ట్‌లను సేవ్ చేయి', 'అన్ని చిత్తుప్రతులను సేవ్ చేయి',
  '保存所有草稿', '保存全部草稿',
  'すべての下書きを保存', '全ての下書きを保存',
  'guardar todos los borradores', 'guarda todos los borradores',
  'احفظ كل المسودات', 'احفظ جميع المسودات',
]);
const bothDrafts = new Set([
  'save both drafts', 'save both the drafts', 'save both these drafts', 'confirm both drafts',
  'enregistre les deux brouillons', 'sauvegarde les deux brouillons',
  'दोनों ड्राफ्ट सेव करो', 'दोनों मसौदे सहेजें',
  'બંને ડ્રાફ્ટ સેવ કરો', 'બંને મુસદ્દા સાચવો',
  'இரண்டு வரைவுகளையும் சேமி', 'இரண்டு வரைவுகளையும் சேமிக்கவும்',
  'రెండు డ్రాఫ్ట్‌లను సేవ్ చేయి', 'రెండు చిత్తుప్రతులను సేవ్ చేయి',
  '保存两个草稿', '把两个草稿都保存',
  '両方の下書きを保存', '二つの下書きを保存',
  'guardar ambos borradores', 'guarda los dos borradores',
  'احفظ المسودتين', 'احفظ كلا المسودتين',
]);

export function saveAllVoiceCommand(text: string, pendingCount: number) {
  if (pendingCount < 1) return false;
  const phrase = text.normalize('NFKC').trim().toLocaleLowerCase()
    .replace(/[.!?।。！؟]+$/u, '').replace(/\s+/gu, ' ')
    .replace(/^(please |s'il vous plaît |por favor )/u, '')
    .replace(/( please| s'il vous plaît| por favor)$/u, '');
  return allDrafts.has(phrase) || (pendingCount === 2 && bothDrafts.has(phrase));
}
