import re
import unicodedata

PATTERNS = {
    "research": (
        r"market research|market size|competitor|rival"
        r"|बाज़ार शोध|बाजार शोध|प्रतिस्पर्धी|प्रतियोगी"
        r"|બજાર સંશોધન|સ્પર્ધક|હરીફ"
        r"|बाजार संशोधन|स्पर्धक"
    ),
    "finance": (
        r"break[- ]?even|financial plan|\bcost (of|per|to make)\b"
        r"|\b(calculate|work out|check|set|decide|fix)\b[^.]{0,30}\b(price|cost|margin)"
        r"|ब्रेक-ईवन|लागत|दाम (तय|जाँच)"
        r"|બ્રેક-ઇવન|પડતર|ભાવ (નક્કી|તપાસ)"
        r"|ब्रेक-इव्हन|उत्पादन खर्च|किंमत (ठरव|तपास)"
    ),
    "plan": (
        r"business plan|\bpitch"
        r"|बिज़नेस प्लान|व्यवसाय योजना|બિઝનેસ પ્લાન"
    ),
    "schemes": (
        r"\bscheme|\blicen[cs]e|\bregist(er|ration)\b|\bgst\b|\bfssai\b|\budyam\b"
        r"|सरकारी योजना|पंजीकरण|पंजीकृत|लाइसेंस"
        r"|સરકારી યોજના|નોંધણી|નોંધાવ|લાઇસન્સ"
        r"|नोंदणी|परवाना"
    ),
    "mentors": r"\bmentor|मेंटर|मार्गदर्शक|માર્ગદર્શક",
}

TRACKER_WORDS = r"\btracker\b|ट्रैकर|ટ્રેકર|ट्रॅकर"

TRACKER_STEP = {
    "en": (
        "Note today's sales and costs",
        "Write them in a notebook or phone note. At the end of the month, add the total to the Growth Tracker.",
    ),
    "hi": (
        "आज की बिक्री और खर्च लिखें",
        "इन्हें कॉपी या फ़ोन के नोट में लिखें। महीने के अंत में कुल जोड़ ग्रोथ ट्रैकर में भरें।",
    ),
    "gu": (
        "આજનું વેચાણ અને ખર્ચ નોંધો",
        "તેને નોટબુક અથવા ફોનની નોટમાં લખો. મહિનાના અંતે કુલ સરવાળો ગ્રોથ ટ્રેકરમાં ભરો.",
    ),
    "mr": (
        "आजची विक्री आणि खर्च लिहा",
        "ते वहीत किंवा फोनच्या नोटमध्ये लिहा. महिन्याच्या शेवटी एकूण बेरीज ग्रोथ ट्रॅकरमध्ये भरा.",
    ),
}


def matches(pattern: str, text: str) -> bool:
    return bool(
        re.search(
            unicodedata.normalize("NFC", pattern),
            unicodedata.normalize("NFC", text),
            re.IGNORECASE,
        )
    )


def linked_area(area: str, title: str, how: str) -> str:
    pattern = PATTERNS.get(area)
    if pattern and matches(pattern, f"{title}. {how}"):
        return area
    return "none"


def tidy(step: dict, language: str) -> dict:
    if step["area"] == "tracker" or matches(TRACKER_WORDS, f"{step['title']}. {step['how']}"):
        title, how = TRACKER_STEP.get(language, TRACKER_STEP["en"])
        return {**step, "title": title, "how": how, "minutes": 10, "area": "none"}
    return {**step, "area": linked_area(step["area"], step["title"], step["how"])}
