from typing import Dict, Optional


def render_alert_preview(
    *,
    zone_id: str,
    zone_name: str,
    risk_level: str,
    air_temp_c: Optional[float],
    nearest_water_name: str = "Nearest NMC Public Piao / Cooling Shelter",
    language: str = "en",
) -> Dict[str, str]:
    temp_str = f"{air_temp_c:.1f}°C" if air_temp_c is not None else "High heat"
    triggered = risk_level in ("High", "Very High")

    templates = {
        "en": (
            f"[HeatShield Nagpur • SIMULATED ALERT]\n"
            f"Zone: {zone_name} ({zone_id}) | Risk: {risk_level} ({temp_str})\n"
            f"Advisory: Avoid direct sun 12:00–16:00. Drink water frequently and check on elderly neighbours.\n"
            f"Nearest cooling/water: {nearest_water_name}.\n"
            f"Note: Simulated alert; official IMD warnings take precedence."
        ),
        "hi": (
            f"[हीटशील्ड नागपुर • सिम्युलेटेड अलर्ट]\n"
            f"क्षेत्र: {zone_name} ({zone_id}) | जोखिम: {risk_level} ({temp_str})\n"
            f"सलाह: दोपहर 12:00 से 4:00 बजे तक सीधी धूप से बचें। बार-बार पानी पिएं और बुजुर्गों का ध्यान रखें।\n"
            f"निकटतम शीतलन/जल केंद्र: {nearest_water_name}।\n"
            f"नोट: यह एक सिम्युलेटेड अलर्ट है; आधिकारिक IMD चेतावनियां सर्वोपरि हैं।"
        ),
        "mr": (
            f"[हीटशील्ड नागपूर • सिम्युलेटेड अलर्ट]\n"
            f"विभाग: {zone_name} ({zone_id}) | धोका: {risk_level} ({temp_str})\n"
            f"सल्ला: दुपारी 12:00 ते 4:00 दरम्यान थेट उन्हात जाणे टाळा. भरपूर पाणी प्या आणि ज्येष्ठांची काळजी घ्या.\n"
            f"जवळचे शीतकरण/पाणपोई केंद्र: {nearest_water_name}.\n"
            f"टीप: हा सिम्युलेटेड अलर्ट आहे; अधिकृत IMD इशाऱ्यांना प्राधान्य राहील."
        ),
    }

    lang = language if language in templates else "en"
    return {
        "zone_id": zone_id,
        "zone_name": zone_name,
        "language": lang,
        "risk_level": risk_level,
        "triggered": str(triggered).lower(),
        "message": templates[lang],
        "disclaimer": "Simulated alert; official IMD warnings take precedence. No real messages sent.",
    }
