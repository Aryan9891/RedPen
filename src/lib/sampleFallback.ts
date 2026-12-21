import type { NoticeItemInput } from "./schema";

/**
 * Saved real Gemini outputs from earlier live runs, used ONLY as a fallback
 * for the 3 built-in sample notices when live AI is unavailable (429/503/offline/timeout).
 * Always passed through `verifyAnalysisItems` before rendering.
 */
const SAVED_SAMPLE_ITEMS: Record<string, NoticeItemInput[]> = {
  "sample-university-fee": [
    {
      category: "money",
      explanation: "Tuition fees for the Spring semester must be paid.",
      explanationHi: "स्प्रिंग सेमेस्टर के लिए ट्यूशन फीस का भुगतान करना होगा।",
      date: null,
      amount: "₹42,500",
      quote:
        "All undergraduate students are notified that tuition fees of ₹42,500 for the Spring 2027 semester must be paid on or before 15th January 2027.",
    },
    {
      category: "deadline",
      explanation: "Tuition fees must be paid on or before the specified date.",
      explanationHi: "ट्यूशन फीस निर्धारित तिथि या उससे पहले जमा करनी होगी।",
      date: "15th January 2027",
      amount: null,
      quote:
        "All undergraduate students are notified that tuition fees of ₹42,500 for the Spring 2027 semester must be paid on or before 15th January 2027.",
    },
    {
      category: "money",
      explanation: "A late fee applies for payments received after the initial due date.",
      explanationHi: "अंतिम तिथि के बाद भुगतान करने पर विलंब शुल्क लगेगा।",
      date: null,
      amount: "Rs. 1,500",
      quote:
        "Payments received after 15th January 2027 will attract a late fee of Rs. 1,500 until 25th January 2027, after which registration closes.",
    },
    {
      category: "deadline",
      explanation: "Late fee applies until this date, after which registration closes.",
      explanationHi: "इस तिथि तक विलंब शुल्क लागू रहेगा, जिसके बाद पंजीकरण बंद हो जाएगा।",
      date: "25th January 2027",
      amount: null,
      quote:
        "Payments received after 15th January 2027 will attract a late fee of Rs. 1,500 until 25th January 2027, after which registration closes.",
    },
    {
      category: "action",
      explanation:
        "Submit the online fee receipt and signed registration form at Academic Block Counter 3 between 10:00 AM and 4:00 PM.",
      explanationHi:
        "सुबह 10:00 बजे से शाम 4:00 बजे के बीच एकेडमिक ब्लॉक काउंटर 3 पर ऑनलाइन फीस रसीद और हस्ताक्षरित पंजीकरण फॉर्म जमा करें।",
      date: null,
      amount: null,
      quote:
        "Required action: Submit the online fee receipt and signed registration form at the Academic Block Counter 3 between 10:00 AM and 4:00 PM.",
    },
    {
      category: "action",
      explanation:
        "Carry your original Student ID card, previous semester grade sheet, and two passport-size photographs.",
      explanationHi:
        "अपना मूल छात्र पहचान पत्र, पिछले सेमेस्टर की मार्कशीट और दो पासपोर्ट साइज फोटो साथ लाएं।",
      date: null,
      amount: null,
      quote:
        "Required papers: Carry your original Student ID card, previous semester grade sheet, and two passport-size photographs.",
    },
  ],
  "sample-municipal-tax": [
    {
      category: "money",
      explanation: "Assessed property tax of ₹6,800 remains unpaid.",
      explanationHi: "₹6,800 का निर्धारित संपत्ति कर अभी भी बकाया है।",
      date: null,
      amount: "₹6,800",
      quote:
        "As per municipal records, your assessed property tax of ₹6,800 remains unpaid for the current assessment cycle.",
    },
    {
      category: "deadline",
      explanation: "Clear the total property tax due on or before the deadline.",
      explanationHi: "निर्धारित तिथि या उससे पहले कुल बकाया संपत्ति कर जमा करें।",
      date: "31/01/2027",
      amount: null,
      quote:
        "You are directed to clear the total due of ₹6,800 on or before 31/01/2027 via the citizen portal or Ward 14 Cash Counter.",
    },
    {
      category: "money",
      explanation: "Late payment triggers an immediate penalty plus monthly interest.",
      explanationHi: "देरी से भुगतान करने पर तुरंत जुर्माना और मासिक ब्याज लगेगा।",
      date: null,
      amount: "Rs. 1,200",
      quote:
        "Failure to pay by 31/01/2027 will result in an immediate penalty of Rs. 1,200 plus 1.5% monthly interest on the unpaid balance.",
    },
    {
      category: "action",
      explanation:
        "Bring this demand notice copy, last year's tax receipt, and Aadhaar or PAN for offline payment.",
      explanationHi:
        "ऑफलाइन भुगतान के लिए इस डिमांड नोटिस की कॉपी, पिछले वर्ष की कर रसीद और आधार या पैन साथ लाएं।",
      date: null,
      amount: null,
      quote:
        "Required papers for offline payment: Bring this demand notice copy, last year's tax receipt, and Aadhaar or PAN for receipt verification.",
    },
  ],
  "sample-scholarship": [
    {
      category: "money",
      explanation: "Eligible scholars receive an annual grant of ₹18,000.",
      explanationHi: "पात्र छात्रों को ₹18,000 का वार्षिक अनुदान मिलता है।",
      date: null,
      amount: "₹18,000",
      quote:
        "Eligible scholars receiving the annual grant of ₹18,000 must complete their renewal application by February 10, 2027.",
    },
    {
      category: "deadline",
      explanation: "Complete the scholarship renewal application by February 10, 2027.",
      explanationHi: "10 फरवरी 2027 तक छात्रवृत्ति नवीनीकरण आवेदन पूरा करें।",
      date: "February 10, 2027",
      amount: null,
      quote:
        "Eligible scholars receiving the annual grant of ₹18,000 must complete their renewal application by February 10, 2027.",
    },
    {
      category: "action",
      explanation:
        "Upload attested copies of your latest semester marksheet and bank passbook front page on the portal.",
      explanationHi:
        "पोर्टल पर अपनी नवीनतम सेमेस्टर मार्कशीट और बैंक पासबुक के पहले पृष्ठ की सत्यापित प्रतियां अपलोड करें।",
      date: null,
      amount: null,
      quote:
        "Required action: Upload attested copies of your latest semester marksheet and bank passbook front page on the state scholarship portal.",
    },
    {
      category: "action",
      explanation:
        "Provide an original family income certificate issued after April 1, 2026 and a bonafide student certificate.",
      explanationHi:
        "1 अप्रैल 2026 के बाद जारी मूल पारिवारिक आय प्रमाण पत्र और कॉलेज से बोनाफाइड छात्र प्रमाण पत्र प्रदान करें।",
      date: null,
      amount: null,
      quote:
        "Required papers: Original family income certificate issued after April 1, 2026 and a bonafide student certificate from your college.",
    },
  ],
};

export function getSavedSampleItems(sampleId: string): NoticeItemInput[] | null {
  return SAVED_SAMPLE_ITEMS[sampleId] ?? null;
}
