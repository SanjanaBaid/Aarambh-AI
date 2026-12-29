from datetime import datetime

from app.documents.pdf_builder import NAVY, ReportPDF, clean_text, format_inr, indian_number
from app.schemas.plan import PlanResult

PLAN_LABELS = {
    "en": {
        "title": "Business Plan", "numbers": "Key numbers", "canvas": "Business model canvas",
        "customer_segments": "Customers", "value_propositions": "Value you offer",
        "channels": "Channels", "customer_relationships": "Customer relationships",
        "revenue_streams": "How you earn", "key_resources": "Key resources",
        "key_activities": "Key activities", "key_partners": "Key partners",
        "cost_structure": "Costs", "executive_summary": "Summary", "problem": "Problem",
        "solution": "Solution", "target_market": "Target market", "marketing": "Marketing",
        "operations": "Operations", "milestones": "First 12 months", "risks": "Risks and responses",
        "pitch": "Pitch", "grant": "Grant application draft", "project_title": "Project title",
        "applicant_background": "About the applicant", "project_description": "Project description",
        "social_impact": "Social impact", "fund_utilisation": "Use of funds",
        "funding_needed": "Funding needed", "tam": "Total market per year",
        "sam": "Reachable market per year", "som": "First-year target",
        "price": "Price per item", "profit_per_item": "Profit per item",
        "break_even_units": "Items per month to cover costs", "total_revenue": "Projected sales",
        "total_profit": "Projected profit",
        "note": "This is an AI draft. Fill in everything in [square brackets] and check every claim before you send it to anyone.",
    },
    "hi": {
        "title": "बिज़नेस प्लान", "numbers": "मुख्य आंकड़े", "canvas": "बिज़नेस मॉडल कैनवास",
        "customer_segments": "ग्राहक", "value_propositions": "आप क्या फ़ायदा देते हैं",
        "channels": "बिक्री के रास्ते", "customer_relationships": "ग्राहकों से रिश्ता",
        "revenue_streams": "कमाई के तरीके", "key_resources": "ज़रूरी साधन",
        "key_activities": "मुख्य काम", "key_partners": "मुख्य साझेदार",
        "cost_structure": "खर्च", "executive_summary": "सार", "problem": "समस्या",
        "solution": "समाधान", "target_market": "लक्षित बाज़ार", "marketing": "प्रचार",
        "operations": "रोज़ का संचालन", "milestones": "पहले 12 महीने", "risks": "जोखिम और उपाय",
        "pitch": "पिच", "grant": "अनुदान आवेदन का मसौदा", "project_title": "परियोजना का नाम",
        "applicant_background": "आवेदक के बारे में", "project_description": "परियोजना का विवरण",
        "social_impact": "सामाजिक असर", "fund_utilisation": "पैसे का उपयोग",
        "funding_needed": "ज़रूरी राशि", "tam": "सालाना कुल बाज़ार",
        "sam": "पहुँच वाला बाज़ार", "som": "पहले साल का लक्ष्य",
        "price": "प्रति वस्तु दाम", "profit_per_item": "प्रति वस्तु मुनाफ़ा",
        "break_even_units": "खर्च निकालने के लिए हर महीने वस्तुएँ", "total_revenue": "अनुमानित बिक्री",
        "total_profit": "अनुमानित मुनाफ़ा",
        "note": "यह AI का बनाया मसौदा है। [कोष्ठक] में लिखी हर जानकारी भरें और भेजने से पहले हर दावे की जाँच करें।",
    },
    "gu": {
        "title": "બિઝનેસ પ્લાન", "numbers": "મુખ્ય આંકડા", "canvas": "બિઝનેસ મોડલ કેનવાસ",
        "customer_segments": "ગ્રાહકો", "value_propositions": "તમે શું ફાયદો આપો છો",
        "channels": "વેચાણના રસ્તા", "customer_relationships": "ગ્રાહક સાથેનો સંબંધ",
        "revenue_streams": "કમાણીની રીતો", "key_resources": "જરૂરી સાધનો",
        "key_activities": "મુખ્ય કામ", "key_partners": "મુખ્ય ભાગીદારો",
        "cost_structure": "ખર્ચ", "executive_summary": "સારાંશ", "problem": "સમસ્યા",
        "solution": "ઉકેલ", "target_market": "લક્ષ્ય બજાર", "marketing": "પ્રચાર",
        "operations": "રોજનું સંચાલન", "milestones": "પહેલા 12 મહિના", "risks": "જોખમ અને ઉપાય",
        "pitch": "પિચ", "grant": "ગ્રાન્ટ અરજીનો મુસદ્દો", "project_title": "પ્રોજેક્ટનું નામ",
        "applicant_background": "અરજદાર વિશે", "project_description": "પ્રોજેક્ટનું વર્ણન",
        "social_impact": "સામાજિક અસર", "fund_utilisation": "પૈસાનો ઉપયોગ",
        "funding_needed": "જરૂરી રકમ", "tam": "વાર્ષિક કુલ બજાર",
        "sam": "પહોંચી શકાય તેવું બજાર", "som": "પહેલા વર્ષનું લક્ષ્ય",
        "price": "વસ્તુ દીઠ ભાવ", "profit_per_item": "વસ્તુ દીઠ નફો",
        "break_even_units": "ખર્ચ કાઢવા દર મહિને વસ્તુઓ", "total_revenue": "અંદાજિત વેચાણ",
        "total_profit": "અંદાજિત નફો",
        "note": "આ AI દ્વારા બનેલો મુસદ્દો છે. [કૌંસ] માંની દરેક વિગત ભરો અને મોકલતા પહેલાં દરેક દાવો તપાસો.",
    },
    "mr": {
        "title": "व्यवसाय योजना", "numbers": "मुख्य आकडे", "canvas": "बिझनेस मॉडेल कॅनव्हास",
        "customer_segments": "ग्राहक", "value_propositions": "तुम्ही देत असलेले मूल्य",
        "channels": "विक्रीचे मार्ग", "customer_relationships": "ग्राहक संबंध",
        "revenue_streams": "कमाई कशी होते", "key_resources": "मुख्य साधने",
        "key_activities": "मुख्य कामे", "key_partners": "मुख्य भागीदार",
        "cost_structure": "खर्च", "executive_summary": "सारांश", "problem": "समस्या",
        "solution": "उपाय", "target_market": "लक्ष्य बाजार", "marketing": "विपणन",
        "operations": "कामकाज", "milestones": "पहिले 12 महिने", "risks": "धोके आणि उपाय",
        "pitch": "पिच", "grant": "अनुदान अर्जाचा मसुदा", "project_title": "प्रकल्पाचे नाव",
        "applicant_background": "अर्जदाराविषयी", "project_description": "प्रकल्पाचे वर्णन",
        "social_impact": "सामाजिक परिणाम", "fund_utilisation": "निधीचा वापर",
        "funding_needed": "लागणारा निधी", "tam": "वर्षाची एकूण बाजारपेठ",
        "sam": "पोहोचण्याजोगी बाजारपेठ", "som": "पहिल्या वर्षाचे लक्ष्य",
        "price": "प्रति वस्तू किंमत", "profit_per_item": "प्रति वस्तू नफा",
        "break_even_units": "खर्च निघण्यासाठी महिन्याला वस्तू", "total_revenue": "अंदाजित विक्री",
        "total_profit": "अंदाजित नफा",
        "note": "हा AI ने तयार केलेला मसुदा आहे. कोणालाही पाठवण्यापूर्वी [चौकटी कंसातील] सर्व माहिती भरा आणि प्रत्येक दावा तपासा.",
    },
}

COUNT_CODES = {"break_even_units"}
CANVAS_ORDER = (
    "customer_segments", "value_propositions", "channels", "customer_relationships",
    "revenue_streams", "key_resources", "key_activities", "key_partners", "cost_structure",
)
SECTION_ORDER = (
    "executive_summary", "problem", "solution", "target_market", "marketing", "operations",
)
GRANT_ORDER = (
    "project_title", "applicant_background", "project_description", "social_impact",
    "fund_utilisation",
)


def build_plan_pdf(result: PlanResult, language: str, created_at: datetime) -> bytes:
    pdf = ReportPDF(language, created_at)
    labels = PLAN_LABELS.get(language, PLAN_LABELS["en"])
    pdf.set_title(labels["title"])
    pdf.set_author("Aarambh")
    pdf.title_block(clean_text(result.business_name), clean_text(result.one_liner))

    if result.key_numbers:
        pdf.heading(labels["numbers"])
        pdf.key_value_table(
            [
                (
                    labels[number.code],
                    indian_number(number.value)
                    if number.code in COUNT_CODES
                    else format_inr(number.value),
                )
                for number in result.key_numbers
            ]
        )

    for key in SECTION_ORDER:
        pdf.heading(labels[key])
        pdf.paragraph(clean_text(getattr(result.plan, key)))

    pdf.heading(labels["canvas"])
    for key in CANVAS_ORDER:
        pdf.ensure_space(20)
        pdf.paragraph(labels[key], 11.5, True, NAVY, gap=1)
        pdf.bullets([clean_text(item) for item in getattr(result.canvas, key)])

    pdf.heading(labels["milestones"])
    pdf.numbered(
        [f"{clean_text(m.period)}: {clean_text(m.goal)}" for m in result.plan.milestones]
    )
    pdf.heading(labels["risks"])
    pdf.bullets(
        [f"{clean_text(r.risk)} - {clean_text(r.response)}" for r in result.plan.risks]
    )

    pdf.add_page()
    pdf.heading(labels["pitch"])
    pdf.paragraph(clean_text(result.pitch.elevator_pitch), 12, True)
    for slide in result.pitch.slides:
        pdf.ensure_space(30)
        pdf.paragraph(clean_text(slide.title), 11.5, True, NAVY, gap=1)
        pdf.bullets([clean_text(point) for point in slide.points])

    pdf.add_page()
    pdf.heading(labels["grant"])
    for key in GRANT_ORDER:
        pdf.ensure_space(20)
        pdf.paragraph(labels[key], 11.5, True, NAVY, gap=1)
        pdf.paragraph(clean_text(getattr(result.grant, key)))

    pdf.ln(4)
    pdf.paragraph(labels["note"], 9, False, (96, 104, 112))
    return pdf.to_bytes()
