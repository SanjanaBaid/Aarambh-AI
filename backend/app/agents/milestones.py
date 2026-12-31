import re
import unicodedata

REGISTER_STEPS = {
    "en": (
        "Register your business",
        "Open Schemes and Compliance, see the registrations you need and follow the steps. Udyam registration is free on the government portal.",
        "You have finished your testing steps, so registering is next.",
    ),
    "hi": (
        "अपना व्यवसाय पंजीकृत करें",
        "योजनाएँ और अनुपालन खोलें, ज़रूरी पंजीकरण देखें और बताए गए कदम पूरे करें। सरकारी पोर्टल पर उद्यम पंजीकरण मुफ़्त है।",
        "आपने जाँच के कदम पूरे कर लिए हैं, अब पंजीकरण की बारी है।",
    ),
    "gu": (
        "તમારો વ્યવસાય નોંધાવો",
        "યોજનાઓ અને પાલન ખોલો, જરૂરી નોંધણી જુઓ અને બતાવેલાં પગલાં પૂરાં કરો. સરકારી પોર્ટલ પર ઉદ્યમ નોંધણી મફત છે.",
        "તમે ચકાસણીનાં પગલાં પૂરાં કર્યાં છે, હવે નોંધણીનો વારો છે.",
    ),
    "mr": (
        "तुमचा व्यवसाय नोंदवा",
        "योजना आणि अनुपालन उघडा, आवश्यक नोंदणी पाहा आणि दिलेल्या पायऱ्या पूर्ण करा. सरकारी पोर्टलवर उद्यम नोंदणी मोफत आहे.",
        "तुम्ही तपासणीची पावले पूर्ण केली आहेत, आता नोंदणीची वेळ आहे.",
    ),
}

REGISTER_TITLES = {title for title, _, _ in REGISTER_STEPS.values()}

BUSINESS_REGISTRATION = (
    r"\budyam\b|regist\w*[^.]{0,30}\bbusiness\b|\bbusiness\b[^.]{0,30}regist"
    r"|(व्यवसाय|बिज़नेस)[^।.]{0,30}(पंजीकरण|पंजीकृत|नोंद)"
    r"|(વ્યવસાય|બિઝનેસ)[^.]{0,30}(નોંધણી|નોંધાવ)"
)


def registration_step(language: str) -> dict:
    title, how, why = REGISTER_STEPS.get(language, REGISTER_STEPS["en"])
    return {"title": title, "how": how, "why": why, "minutes": 30, "area": "schemes"}


def is_milestone(title: str) -> bool:
    return title in REGISTER_TITLES


def registers_business(step: dict) -> bool:
    text = unicodedata.normalize("NFC", f"{step['title']}. {step['how']}")
    pattern = unicodedata.normalize("NFC", BUSINESS_REGISTRATION)
    return bool(re.search(pattern, text, re.IGNORECASE))
