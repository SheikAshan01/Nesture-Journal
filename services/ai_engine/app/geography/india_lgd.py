"""India LGD Administrative Geography Master: All 28 States, 8 UTs, and Districts.
Official reference: https://lgdirectory.gov.in/
"""

import json
from datetime import datetime, timezone
from typing import Any, Dict, List
from sqlalchemy.orm import Session
from app.db.models import GeoState, GeoDistrict

# All 28 States + 8 Union Territories of India with Official LGD Codes & Languages
INDIA_STATES_AND_UTS: List[Dict[str, Any]] = [
    # 28 States
    {"name": "Andhra Pradesh", "stateCode": "IN-AP", "lgdCode": "28", "regionType": "STATE", "aliases": ["AP", "Seemandhra"], "localNames": {"te": "ఆంధ్రప్రదేశ్"}, "transliterations": ["Andhra", "Andhrapradesh"], "primaryLanguages": ["te", "en"], "districts": [
        {"name": "Visakhapatnam", "lgdCode": "520", "aliases": ["Vizag"], "localNames": {"te": "విశాఖపట్నం"}, "majorCities": ["Visakhapatnam", "Bheemunipatnam", "Gajuwaka"]},
        {"name": "Vijayawada (NTR)", "lgdCode": "749", "aliases": ["NTR", "Vijayawada"], "localNames": {"te": "విజయవాడ"}, "majorCities": ["Vijayawada", "Nandigama", "Jaggayyapeta"]},
        {"name": "Guntur", "lgdCode": "506", "aliases": ["Amaravati Region"], "localNames": {"te": "గుంటూరు"}, "majorCities": ["Guntur", "Mangalagiri", "Tenali"]},
        {"name": "Tirupati", "lgdCode": "752", "aliases": ["Tirupathi"], "localNames": {"te": "తిరుపతి"}, "majorCities": ["Tirupati", "Srikalahasti", "Renigunta"]},
        {"name": "Kurnool", "lgdCode": "511", "aliases": [], "localNames": {"te": "కర్నూలు"}, "majorCities": ["Kurnool", "Adoni"]},
    ]},
    {"name": "Arunachal Pradesh", "stateCode": "IN-AR", "lgdCode": "12", "regionType": "STATE", "aliases": ["AR"], "localNames": {"hi": "अरुणाचल प्रदेश"}, "transliterations": ["Arunachal"], "primaryLanguages": ["en", "hi"], "districts": [
        {"name": "Itanagar Capital Complex", "lgdCode": "678", "aliases": ["Itanagar", "Papum Pare"], "localNames": {"hi": "ईटानगर"}, "majorCities": ["Itanagar", "Naharlagun"]},
        {"name": "Tawang", "lgdCode": "241", "aliases": [], "localNames": {}, "majorCities": ["Tawang"]},
    ]},
    {"name": "Assam", "stateCode": "IN-AS", "lgdCode": "18", "regionType": "STATE", "aliases": ["AS"], "localNames": {"as": "অসম"}, "transliterations": ["Asom"], "primaryLanguages": ["as", "bn", "en"], "districts": [
        {"name": "Kamrup Metropolitan", "lgdCode": "612", "aliases": ["Guwahati"], "localNames": {"as": "কামৰূপ মহানগৰ"}, "majorCities": ["Guwahati", "Dispur"]},
        {"name": "Dibrugarh", "lgdCode": "286", "aliases": [], "localNames": {"as": "ডিব্ৰুগড়"}, "majorCities": ["Dibrugarh", "Naharkatiya"]},
        {"name": "Silchar (Cachar)", "lgdCode": "282", "aliases": ["Cachar", "Silchar"], "localNames": {"bn": "শিলচর"}, "majorCities": ["Silchar"]},
    ]},
    {"name": "Bihar", "stateCode": "IN-BR", "lgdCode": "10", "regionType": "STATE", "aliases": ["BR"], "localNames": {"hi": "बिहार"}, "transliterations": ["Bihar"], "primaryLanguages": ["hi", "en", "ur"], "districts": [
        {"name": "Patna", "lgdCode": "212", "aliases": ["Patliputra"], "localNames": {"hi": "पटना"}, "majorCities": ["Patna", "Danapur", "Bihta"]},
        {"name": "Gaya", "lgdCode": "196", "aliases": ["Bodh Gaya"], "localNames": {"hi": "गया"}, "majorCities": ["Gaya", "Bodh Gaya"]},
        {"name": "Muzaffarpur", "lgdCode": "208", "aliases": [], "localNames": {"hi": "मुजफ्फरपुर"}, "majorCities": ["Muzaffarpur"]},
        {"name": "Bhagalpur", "lgdCode": "189", "aliases": [], "localNames": {"hi": "भागलपुर"}, "majorCities": ["Bhagalpur"]},
    ]},
    {"name": "Chhattisgarh", "stateCode": "IN-CG", "lgdCode": "22", "regionType": "STATE", "aliases": ["CG", "Chattisgarh"], "localNames": {"hi": "छत्तीसगढ़"}, "transliterations": ["Chattisgarh"], "primaryLanguages": ["hi", "en"], "districts": [
        {"name": "Raipur", "lgdCode": "387", "aliases": ["Nava Raipur", "Atal Nagar"], "localNames": {"hi": "रायपुर"}, "majorCities": ["Raipur", "Nava Raipur"]},
        {"name": "Bilaspur", "lgdCode": "375", "aliases": [], "localNames": {"hi": "बिलासपुर"}, "majorCities": ["Bilaspur"]},
        {"name": "Durg", "lgdCode": "378", "aliases": ["Bhilai"], "localNames": {"hi": "दुर्ग"}, "majorCities": ["Durg", "Bhilai"]},
    ]},
    {"name": "Goa", "stateCode": "IN-GA", "lgdCode": "30", "regionType": "STATE", "aliases": ["GA"], "localNames": {"mr": "गोवा"}, "transliterations": ["Goa"], "primaryLanguages": ["en", "mr"], "districts": [
        {"name": "North Goa", "lgdCode": "551", "aliases": ["Panaji", "Mapusa"], "localNames": {"mr": "उत्तर गोवा"}, "majorCities": ["Panaji", "Mapusa", "Porvorim", "Mopa"]},
        {"name": "South Goa", "lgdCode": "552", "aliases": ["Margao", "Vasco"], "localNames": {"mr": "दक्षिण गोवा"}, "majorCities": ["Margao", "Vasco da Gama"]},
    ]},
    {"name": "Gujarat", "stateCode": "IN-GJ", "lgdCode": "24", "regionType": "STATE", "aliases": ["GJ"], "localNames": {"gu": "ગુજરાત"}, "transliterations": ["Gujrat"], "primaryLanguages": ["gu", "hi", "en"], "districts": [
        {"name": "Ahmedabad", "lgdCode": "438", "aliases": ["Amdavad", "Dholera"], "localNames": {"gu": "અમદાવાદ"}, "majorCities": ["Ahmedabad", "Sanand", "Dholera"]},
        {"name": "Surat", "lgdCode": "459", "aliases": ["Diamond City"], "localNames": {"gu": "સુરત"}, "majorCities": ["Surat", "Hazira", "Navsari"]},
        {"name": "Vadodara", "lgdCode": "462", "aliases": ["Baroda"], "localNames": {"gu": "વડોદરા"}, "majorCities": ["Vadodara", "Waghodia"]},
        {"name": "Gandhinagar", "lgdCode": "446", "aliases": ["GIFT City"], "localNames": {"gu": "ગાંધીનગર"}, "majorCities": ["Gandhinagar", "GIFT City"]},
        {"name": "Rajkot", "lgdCode": "456", "aliases": [], "localNames": {"gu": "રાજકોટ"}, "majorCities": ["Rajkot"]},
    ]},
    {"name": "Haryana", "stateCode": "IN-HR", "lgdCode": "06", "regionType": "STATE", "aliases": ["HR", "NCR Haryana"], "localNames": {"hi": "हरियाणा"}, "transliterations": ["Hariyana"], "primaryLanguages": ["hi", "pa", "en"], "districts": [
        {"name": "Gurugram", "lgdCode": "62", "aliases": ["Gurgaon", "Dwarka Expressway"], "localNames": {"hi": "गुरुग्राम"}, "majorCities": ["Gurugram", "Sohna", "Manesar"]},
        {"name": "Faridabad", "lgdCode": "60", "aliases": ["Greater Faridabad"], "localNames": {"hi": "फरीदाबाद"}, "majorCities": ["Faridabad", "Ballabgarh"]},
        {"name": "Sonipat", "lgdCode": "74", "aliases": ["Sonepat"], "localNames": {"hi": "सोनीपत"}, "majorCities": ["Sonipat", "Kundli"]},
        {"name": "Panipat", "lgdCode": "71", "aliases": [], "localNames": {"hi": "पानीपत"}, "majorCities": ["Panipat"]},
        {"name": "Panchkula", "lgdCode": "70", "aliases": ["Tricity"], "localNames": {"hi": "पंचकूला"}, "majorCities": ["Panchkula"]},
    ]},
    {"name": "Himachal Pradesh", "stateCode": "IN-HP", "lgdCode": "02", "regionType": "STATE", "aliases": ["HP"], "localNames": {"hi": "हिमाचल प्रदेश"}, "transliterations": ["Himachal"], "primaryLanguages": ["hi", "en"], "districts": [
        {"name": "Shimla", "lgdCode": "23", "aliases": ["Simla"], "localNames": {"hi": "शिमला"}, "majorCities": ["Shimla", "Solan"]},
        {"name": "Kangra", "lgdCode": "18", "aliases": ["Dharamshala"], "localNames": {"hi": "कांगड़ा"}, "majorCities": ["Dharamshala", "Kangra"]},
        {"name": "Kullu", "lgdCode": "20", "aliases": ["Manali"], "localNames": {"hi": "कुल्लू"}, "majorCities": ["Kullu", "Manali"]},
    ]},
    {"name": "Jharkhand", "stateCode": "IN-JH", "lgdCode": "20", "regionType": "STATE", "aliases": ["JH"], "localNames": {"hi": "झारखंड"}, "transliterations": ["Jharkhand"], "primaryLanguages": ["hi", "en"], "districts": [
        {"name": "Ranchi", "lgdCode": "340", "aliases": [], "localNames": {"hi": "रांची"}, "majorCities": ["Ranchi"]},
        {"name": "East Singhbhum", "lgdCode": "328", "aliases": ["Jamshedpur", "Tatanagar"], "localNames": {"hi": "जमशेदपुर"}, "majorCities": ["Jamshedpur"]},
        {"name": "Dhanbad", "lgdCode": "326", "aliases": [], "localNames": {"hi": "धनबाद"}, "majorCities": ["Dhanbad"]},
    ]},
    {"name": "Karnataka", "stateCode": "IN-KA", "lgdCode": "29", "regionType": "STATE", "aliases": ["KA"], "localNames": {"kn": "ಕರ್ನಾಟಕ"}, "transliterations": ["Karnatak"], "primaryLanguages": ["kn", "en"], "districts": [
        {"name": "Bengaluru Urban", "lgdCode": "525", "aliases": ["Bangalore", "Bengaluru", "Whitefield", "Electronic City"], "localNames": {"kn": "ಬೆಂಗಳೂರು ನಗರ"}, "majorCities": ["Bengaluru", "Yelahanka", "Whitefield", "Sarjapur"]},
        {"name": "Bengaluru Rural", "lgdCode": "526", "aliases": ["Devanahalli", "Doddaballapur"], "localNames": {"kn": "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ"}, "majorCities": ["Devanahalli", "Hoskote"]},
        {"name": "Mysuru", "lgdCode": "540", "aliases": ["Mysore"], "localNames": {"kn": "ಮೈಸೂರು"}, "majorCities": ["Mysuru"]},
        {"name": "Dakshina Kannada", "lgdCode": "531", "aliases": ["Mangaluru", "Mangalore"], "localNames": {"kn": "ದಕ್ಷಿಣ ಕನ್ನಡ"}, "majorCities": ["Mangaluru"]},
        {"name": "Dharwad", "lgdCode": "533", "aliases": ["Hubballi", "Hubli"], "localNames": {"kn": "ಧಾರವಾಡ"}, "majorCities": ["Hubballi", "Dharwad"]},
        {"name": "Belagavi", "lgdCode": "524", "aliases": ["Belgaum"], "localNames": {"kn": "ಬೆಳಗಾವಿ"}, "majorCities": ["Belagavi"]},
    ]},
    {"name": "Kerala", "stateCode": "IN-KL", "lgdCode": "32", "regionType": "STATE", "aliases": ["KL"], "localNames": {"ml": "കേരളം"}, "transliterations": ["Keralam"], "primaryLanguages": ["ml", "en"], "districts": [
        {"name": "Ernakulam", "lgdCode": "555", "aliases": ["Kochi", "Cochin", "Kakkanad"], "localNames": {"ml": "എറണാകുളം"}, "majorCities": ["Kochi", "Kakkanad", "Aluva"]},
        {"name": "Thiruvananthapuram", "lgdCode": "566", "aliases": ["Trivandrum", "Technopark"], "localNames": {"ml": "തിരുവനന്തപുരം"}, "majorCities": ["Thiruvananthapuram", "Kazhakootam"]},
        {"name": "Kozhikode", "lgdCode": "561", "aliases": ["Calicut"], "localNames": {"ml": "കോഴിക്കോട്"}, "majorCities": ["Kozhikode"]},
        {"name": "Thrissur", "lgdCode": "567", "aliases": ["Trichur"], "localNames": {"ml": "തൃശ്ശൂർ"}, "majorCities": ["Thrissur"]},
    ]},
    {"name": "Madhya Pradesh", "stateCode": "IN-MP", "lgdCode": "23", "regionType": "STATE", "aliases": ["MP"], "localNames": {"hi": "मध्य प्रदेश"}, "transliterations": ["Madhya Pradesh"], "primaryLanguages": ["hi", "en"], "districts": [
        {"name": "Indore", "lgdCode": "410", "aliases": ["Super Corridor", "Pithampur"], "localNames": {"hi": "इंदौर"}, "majorCities": ["Indore", "Mhow"]},
        {"name": "Bhopal", "lgdCode": "396", "aliases": [], "localNames": {"hi": "भोपाल"}, "majorCities": ["Bhopal"]},
        {"name": "Jabalpur", "lgdCode": "411", "aliases": [], "localNames": {"hi": "जबलपुर"}, "majorCities": ["Jabalpur"]},
        {"name": "Gwalior", "lgdCode": "406", "aliases": [], "localNames": {"hi": "ग्वालियर"}, "majorCities": ["Gwalior"]},
    ]},
    {"name": "Maharashtra", "stateCode": "IN-MH", "lgdCode": "27", "regionType": "STATE", "aliases": ["MH"], "localNames": {"mr": "महाराष्ट्र"}, "transliterations": ["Maharashtra"], "primaryLanguages": ["mr", "hi", "en"], "districts": [
        {"name": "Mumbai City", "lgdCode": "482", "aliases": ["Mumbai", "South Mumbai", "Worli", "BKC", "Dharavi"], "localNames": {"mr": "मुंबई शहर"}, "majorCities": ["Mumbai", "Byculla", "Dharavi", "Lower Parel", "Nariman Point", "Colaba", "Dadar", "Matunga"]},
        {"name": "Mumbai Suburban", "lgdCode": "483", "aliases": ["Andheri", "Bandra", "Borivali", "Powai"], "localNames": {"mr": "मुंबई उपनगर"}, "majorCities": ["Bandra", "Andheri", "Powai", "Chembur", "Ghatkopar", "Malad", "Goregaon", "Kandivali", "Juhu"]},
        {"name": "Pune", "lgdCode": "490", "aliases": ["Poona", "Hinjewadi", "Kharadi"], "localNames": {"mr": "पुणे"}, "majorCities": ["Pune", "Pimpri-Chinchwad", "Hinjewadi"]},
        {"name": "Thane", "lgdCode": "497", "aliases": ["Navi Mumbai", "Kalyan", "Dombivli"], "localNames": {"mr": "ठाणे"}, "majorCities": ["Thane", "Navi Mumbai", "Kalyan"]},
        {"name": "Raigad", "lgdCode": "491", "aliases": ["Panvel", "Alibaug", "NMIA"], "localNames": {"mr": "रायगड"}, "majorCities": ["Panvel", "Alibaug", "Karjat"]},
        {"name": "Nagpur", "lgdCode": "484", "aliases": ["MIHAN"], "localNames": {"mr": "नागपूर"}, "majorCities": ["Nagpur"]},
        {"name": "Nashik", "lgdCode": "486", "aliases": ["Nasik"], "localNames": {"mr": "नाशिक"}, "majorCities": ["Nashik"]},
    ]},
    {"name": "Manipur", "stateCode": "IN-MN", "lgdCode": "14", "regionType": "STATE", "aliases": ["MN"], "localNames": {"en": "Manipur"}, "transliterations": ["Manipur"], "primaryLanguages": ["en", "hi"], "districts": [
        {"name": "Imphal West", "lgdCode": "255", "aliases": ["Imphal"], "localNames": {}, "majorCities": ["Imphal"]},
        {"name": "Imphal East", "lgdCode": "254", "aliases": [], "localNames": {}, "majorCities": ["Porompat"]},
    ]},
    {"name": "Meghalaya", "stateCode": "IN-ML", "lgdCode": "17", "regionType": "STATE", "aliases": ["ML"], "localNames": {"en": "Meghalaya"}, "transliterations": ["Meghalaya"], "primaryLanguages": ["en", "hi"], "districts": [
        {"name": "East Khasi Hills", "lgdCode": "274", "aliases": ["Shillong"], "localNames": {}, "majorCities": ["Shillong"]},
    ]},
    {"name": "Mizoram", "stateCode": "IN-MZ", "lgdCode": "15", "regionType": "STATE", "aliases": ["MZ"], "localNames": {"en": "Mizoram"}, "transliterations": ["Mizoram"], "primaryLanguages": ["en"], "districts": [
        {"name": "Aizawl", "lgdCode": "261", "aliases": [], "localNames": {}, "majorCities": ["Aizawl"]},
    ]},
    {"name": "Nagaland", "stateCode": "IN-NL", "lgdCode": "13", "regionType": "STATE", "aliases": ["NL"], "localNames": {"en": "Nagaland"}, "transliterations": ["Nagaland"], "primaryLanguages": ["en"], "districts": [
        {"name": "Kohima", "lgdCode": "246", "aliases": [], "localNames": {}, "majorCities": ["Kohima"]},
        {"name": "Dimapur", "lgdCode": "244", "aliases": [], "localNames": {}, "majorCities": ["Dimapur"]},
    ]},
    {"name": "Odisha", "stateCode": "IN-OD", "lgdCode": "21", "regionType": "STATE", "aliases": ["OR", "Orissa"], "localNames": {"or": "ଓଡ଼ିଶା"}, "transliterations": ["Orissa"], "primaryLanguages": ["or", "en"], "districts": [
        {"name": "Khordha", "lgdCode": "362", "aliases": ["Bhubaneswar", "BBSR"], "localNames": {"or": "ଭୁବନେଶ୍ୱର"}, "majorCities": ["Bhubaneswar", "Khordha"]},
        {"name": "Cuttack", "lgdCode": "354", "aliases": [], "localNames": {"or": "କଟକ"}, "majorCities": ["Cuttack"]},
        {"name": "Puri", "lgdCode": "368", "aliases": [], "localNames": {"or": "ପୁରୀ"}, "majorCities": ["Puri"]},
    ]},
    {"name": "Punjab", "stateCode": "IN-PB", "lgdCode": "03", "regionType": "STATE", "aliases": ["PB"], "localNames": {"pa": "ਪੰਜਾਬ"}, "transliterations": ["Panjab"], "primaryLanguages": ["pa", "hi", "en"], "districts": [
        {"name": "SAS Nagar", "lgdCode": "49", "aliases": ["Mohali", "New Chandigarh", "Zirakpur"], "localNames": {"pa": "ਮੋਹਾਲੀ"}, "majorCities": ["Mohali", "Zirakpur", "Kharar"]},
        {"name": "Ludhiana", "lgdCode": "42", "aliases": [], "localNames": {"pa": "ਲੁਧਿਆਣਾ"}, "majorCities": ["Ludhiana"]},
        {"name": "Amritsar", "lgdCode": "32", "aliases": [], "localNames": {"pa": "ਅੰਮ੍ਰਿਤਸਰ"}, "majorCities": ["Amritsar"]},
        {"name": "Jalandhar", "lgdCode": "39", "aliases": [], "localNames": {"pa": "ਜਲੰਧਰ"}, "majorCities": ["Jalandhar"]},
    ]},
    {"name": "Rajasthan", "stateCode": "IN-RJ", "lgdCode": "08", "regionType": "STATE", "aliases": ["RJ"], "localNames": {"hi": "राजस्थान"}, "transliterations": ["Rajsthan"], "primaryLanguages": ["hi", "en"], "districts": [
        {"name": "Jaipur", "lgdCode": "110", "aliases": ["Pink City"], "localNames": {"hi": "जयपुर"}, "majorCities": ["Jaipur"]},
        {"name": "Udaipur", "lgdCode": "126", "aliases": [], "localNames": {"hi": "उदयपुर"}, "majorCities": ["Udaipur"]},
        {"name": "Jodhpur", "lgdCode": "113", "aliases": [], "localNames": {"hi": "जोधपुर"}, "majorCities": ["Jodhpur"]},
        {"name": "Alwar", "lgdCode": "97", "aliases": ["Bhiwadi", "Neemrana"], "localNames": {"hi": "अलवर"}, "majorCities": ["Bhiwadi", "Alwar", "Neemrana"]},
    ]},
    {"name": "Sikkim", "stateCode": "IN-SK", "lgdCode": "11", "regionType": "STATE", "aliases": ["SK"], "localNames": {"en": "Sikkim"}, "transliterations": ["Sikkim"], "primaryLanguages": ["en", "hi"], "districts": [
        {"name": "Gangtok", "lgdCode": "225", "aliases": ["East Sikkim"], "localNames": {}, "majorCities": ["Gangtok"]},
    ]},
    {"name": "Tamil Nadu", "stateCode": "IN-TN", "lgdCode": "33", "regionType": "STATE", "aliases": ["TN", "Tamilnadu"], "localNames": {"ta": "தமிழ்நாடு"}, "transliterations": ["Tamilnadu"], "primaryLanguages": ["ta", "en"], "districts": [
        {"name": "Chennai", "lgdCode": "568", "aliases": ["Madras", "OMR", "ECR"], "localNames": {"ta": "சென்னை"}, "majorCities": ["Chennai", "Guindy", "Sholinganallur", "Adyar", "Anna Nagar", "Velachery", "Perungudi", "Porur"]},
        {"name": "Coimbatore", "lgdCode": "569", "aliases": ["Kovai"], "localNames": {"ta": "கோயம்புத்தூர்"}, "majorCities": ["Coimbatore", "Pollachi", "Mettupalayam", "Valparai", "Sulur", "Kinathukadavu", "Saravanampatti", "Peelamedu"]},
        {"name": "Dindigul", "lgdCode": "572", "aliases": [], "localNames": {"ta": "திண்டுக்கல்"}, "majorCities": ["Dindigul", "Palani", "Kodaikanal", "Oddanchatram", "Vedasandur", "Nilakottai", "Natham", "Batlagundu"]},
        {"name": "Chengalpattu", "lgdCode": "730", "aliases": ["Tambaram", "Maraimalai Nagar", "Kelambakkam", "Mahabalipuram"], "localNames": {"ta": "செங்கல்பட்டு"}, "majorCities": ["Chengalpattu", "Tambaram", "Maraimalai Nagar", "Kelambakkam", "Mahabalipuram", "Chromepet", "Pallavaram", "Guduvanchery"]},
        {"name": "Kancheepuram", "lgdCode": "574", "aliases": ["Kanchipuram", "Sriperumbudur", "Oragadam"], "localNames": {"ta": "காஞ்சிபுரம்"}, "majorCities": ["Kancheepuram", "Sriperumbudur", "Oragadam", "Walajabad"]},
        {"name": "Thiruvallur", "lgdCode": "589", "aliases": ["Tiruvallur", "Avadi", "Ambattur"], "localNames": {"ta": "திருவள்ளூர்"}, "majorCities": ["Thiruvallur", "Tiruvallur", "Avadi", "Ambattur", "Poonamallee", "Ponneri", "Gummidipoondi"]},
        {"name": "Madurai", "lgdCode": "578", "aliases": [], "localNames": {"ta": "மதுரை"}, "majorCities": ["Madurai", "Melur", "Thirumangalam", "Usilampatti"]},
        {"name": "Tiruchirappalli", "lgdCode": "591", "aliases": ["Trichy"], "localNames": {"ta": "திருச்சிராப்பள்ளி"}, "majorCities": ["Tiruchirappalli", "Srirangam", "Thuvakudi", "Manapparai"]},
        {"name": "Salem", "lgdCode": "584", "aliases": [], "localNames": {"ta": "சேலம்"}, "majorCities": ["Salem", "Mettur", "Attur", "Yercaud"]},
        {"name": "Tirunelveli", "lgdCode": "592", "aliases": ["Nellai"], "localNames": {"ta": "திருநெல்வேலி"}, "majorCities": ["Tirunelveli", "Palayamkottai", "Ambasamudram"]},
        {"name": "Erode", "lgdCode": "573", "aliases": [], "localNames": {"ta": "ஈரோடு"}, "majorCities": ["Erode", "Gobichettipalayam", "Bhavani", "Sathyamangalam", "Perundurai"]},
        {"name": "Krishnagiri", "lgdCode": "577", "aliases": ["Hosur"], "localNames": {"ta": "கிருஷ்ணகிரி"}, "majorCities": ["Hosur", "Krishnagiri", "Denkanikottai", "Bargur"]},
        {"name": "Tiruppur", "lgdCode": "634", "aliases": ["Tirupur"], "localNames": {"ta": "திருப்பூர்"}, "majorCities": ["Tiruppur", "Avinashi", "Udumalpet", "Dharapuram", "Palladam", "Kangeyam"]},
        {"name": "The Nilgiris", "lgdCode": "587", "aliases": ["Nilgiris", "Ooty"], "localNames": {"ta": "நீலகிரி"}, "majorCities": ["Ooty", "Udhagamandalam", "Coonoor", "Kotagiri", "Gudalur"]},
        {"name": "Kanniyakumari", "lgdCode": "575", "aliases": ["Kanyakumari", "Nagercoil"], "localNames": {"ta": "கன்னியாகுமரி"}, "majorCities": ["Nagercoil", "Kanniyakumari", "Marthandam"]},
        {"name": "Thoothukkudi", "lgdCode": "594", "aliases": ["Tuticorin"], "localNames": {"ta": "தூத்துக்குடி"}, "majorCities": ["Thoothukkudi", "Tuticorin", "Kovilpatti", "Tiruchendur"]},
        {"name": "Theni", "lgdCode": "588", "aliases": [], "localNames": {"ta": "தேனி"}, "majorCities": ["Theni", "Bodinayakanur", "Periyakulam", "Cumbum"]},
        {"name": "Vellore", "lgdCode": "595", "aliases": [], "localNames": {"ta": "வேலூர்"}, "majorCities": ["Vellore", "Katpadi", "Gudiyatham"]},
        {"name": "Ranipet", "lgdCode": "731", "aliases": [], "localNames": {"ta": "ராணிப்பேட்டை"}, "majorCities": ["Ranipet", "Arcot", "Walajapet", "Arakkonam"]},
        {"name": "Thanjavur", "lgdCode": "586", "aliases": [], "localNames": {"ta": "தஞ்சாவூர்"}, "majorCities": ["Thanjavur", "Kumbakonam", "Pattukkottai"]},
        {"name": "Cuddalore", "lgdCode": "570", "aliases": [], "localNames": {"ta": "கடலூர்"}, "majorCities": ["Cuddalore", "Neyveli", "Chidambaram"]},
        {"name": "Viluppuram", "lgdCode": "596", "aliases": ["Villupuram"], "localNames": {"ta": "விழுப்புரம்"}, "majorCities": ["Viluppuram", "Tindivanam"]},
    ]},
    {"name": "Telangana", "stateCode": "IN-TG", "lgdCode": "36", "regionType": "STATE", "aliases": ["TS", "TG"], "localNames": {"te": "తెలంగాణ"}, "transliterations": ["Telengana"], "primaryLanguages": ["te", "ur", "en"], "districts": [
        {"name": "Hyderabad", "lgdCode": "507", "aliases": ["HITEC City", "Gachibowli"], "localNames": {"te": "హైదరాబాద్"}, "majorCities": ["Hyderabad"]},
        {"name": "Rangareddy", "lgdCode": "516", "aliases": ["Kokapet", "Neopolis", "Financial District"], "localNames": {"te": "రంగారెడ్డి"}, "majorCities": ["Kokapet", "Shamshabad", "Narsingi"]},
        {"name": "Medchal-Malkajgiri", "lgdCode": "717", "aliases": ["Medchal", "Kompally", "Uppal"], "localNames": {"te": "మేడ్చల్"}, "majorCities": ["Kompally", "Uppal"]},
        {"name": "Warangal", "lgdCode": "522", "aliases": ["Hanumakonda"], "localNames": {"te": "వరంగల్"}, "majorCities": ["Warangal"]},
    ]},
    {"name": "Tripura", "stateCode": "IN-TR", "lgdCode": "16", "regionType": "STATE", "aliases": ["TR"], "localNames": {"bn": "ত্রিপুরা"}, "transliterations": ["Tripura"], "primaryLanguages": ["bn", "en"], "districts": [
        {"name": "West Tripura", "lgdCode": "272", "aliases": ["Agartala"], "localNames": {"bn": "আগরতলা"}, "majorCities": ["Agartala"]},
    ]},
    {"name": "Uttar Pradesh", "stateCode": "IN-UP", "lgdCode": "09", "regionType": "STATE", "aliases": ["UP"], "localNames": {"hi": "उत्तर प्रदेश"}, "transliterations": ["Uttarpradesh"], "primaryLanguages": ["hi", "ur", "en"], "districts": [
        {"name": "Gautam Buddha Nagar", "lgdCode": "144", "aliases": ["Noida", "Greater Noida", "Jewar", "Yamuna Expressway", "YEIDA"], "localNames": {"hi": "गौतम बुद्ध नगर"}, "majorCities": ["Noida", "Greater Noida", "Jewar", "Dadri"]},
        {"name": "Ghaziabad", "lgdCode": "145", "aliases": ["Indirapuram", "Raj Nagar Extension"], "localNames": {"hi": "गाजियाबाद"}, "majorCities": ["Ghaziabad"]},
        {"name": "Lucknow", "lgdCode": "162", "aliases": ["Gomti Nagar"], "localNames": {"hi": "लखनऊ"}, "majorCities": ["Lucknow"]},
        {"name": "Kanpur Nagar", "lgdCode": "157", "aliases": ["Kanpur"], "localNames": {"hi": "कानपुर"}, "majorCities": ["Kanpur"]},
        {"name": "Varanasi", "lgdCode": "187", "aliases": ["Kashi", "Benares"], "localNames": {"hi": "वाराणसी"}, "majorCities": ["Varanasi"]},
        {"name": "Ayodhya", "lgdCode": "140", "aliases": ["Faizabad"], "localNames": {"hi": "अयोध्या"}, "majorCities": ["Ayodhya"]},
        {"name": "Agra", "lgdCode": "118", "aliases": [], "localNames": {"hi": "आगरा"}, "majorCities": ["Agra"]},
    ]},
    {"name": "Uttarakhand", "stateCode": "IN-UK", "lgdCode": "05", "regionType": "STATE", "aliases": ["UK", "UA", "Uttaranchal"], "localNames": {"hi": "उत्तराखंड"}, "transliterations": ["Uttaranchal"], "primaryLanguages": ["hi", "en"], "districts": [
        {"name": "Dehradun", "lgdCode": "56", "aliases": ["Mussoorie", "Rishikesh"], "localNames": {"hi": "देहरादून"}, "majorCities": ["Dehradun", "Rishikesh"]},
        {"name": "Haridwar", "lgdCode": "58", "aliases": ["Roorkee"], "localNames": {"hi": "हरिद्वार"}, "majorCities": ["Haridwar", "Roorkee"]},
        {"name": "Nainital", "lgdCode": "61", "aliases": ["Haldwani"], "localNames": {"hi": "नैनीताल"}, "majorCities": ["Haldwani", "Nainital"]},
    ]},
    {"name": "West Bengal", "stateCode": "IN-WB", "lgdCode": "19", "regionType": "STATE", "aliases": ["WB"], "localNames": {"bn": "পশ্চিমবঙ্গ"}, "transliterations": ["Bangla"], "primaryLanguages": ["bn", "hi", "en"], "districts": [
        {"name": "Kolkata", "lgdCode": "315", "aliases": ["Calcutta", "Salt Lake"], "localNames": {"bn": "কলকাতা"}, "majorCities": ["Kolkata"]},
        {"name": "North 24 Parganas", "lgdCode": "303", "aliases": ["Rajarhat", "New Town Kolkata", "New Town"], "localNames": {"bn": "উত্তর ২৪ পরগনা"}, "majorCities": ["Rajarhat", "Barasat", "Bidhannagar", "New Town"]},
        {"name": "Howrah", "lgdCode": "313", "aliases": ["Haora"], "localNames": {"bn": "হাওড়া"}, "majorCities": ["Howrah"]},
        {"name": "Darjeeling", "lgdCode": "311", "aliases": ["Siliguri"], "localNames": {"bn": "দার্জিলিং"}, "majorCities": ["Siliguri", "Darjeeling"]},
    ]},

    # 8 Union Territories
    {"name": "Andaman and Nicobar Islands", "stateCode": "IN-AN", "lgdCode": "35", "regionType": "UT", "aliases": ["Andaman & Nicobar"], "localNames": {"hi": "अंडमान और निकोबार"}, "transliterations": ["Andaman"], "primaryLanguages": ["hi", "en"], "districts": [
        {"name": "South Andaman", "lgdCode": "604", "aliases": ["Port Blair", "Sri Vijaya Puram"], "localNames": {}, "majorCities": ["Port Blair"]},
    ]},
    {"name": "Chandigarh", "stateCode": "IN-CH", "lgdCode": "04", "regionType": "UT", "aliases": ["CH", "Tricity"], "localNames": {"hi": "चंडीगढ़", "pa": "ਚੰਡੀਗੜ੍ਹ"}, "transliterations": ["Chandigarh"], "primaryLanguages": ["en", "hi", "pa"], "districts": [
        {"name": "Chandigarh", "lgdCode": "54", "aliases": [], "localNames": {"hi": "चंडीगढ़"}, "majorCities": ["Chandigarh"]},
    ]},
    {"name": "Dadra and Nagar Haveli and Daman and Diu", "stateCode": "IN-DN", "lgdCode": "38", "regionType": "UT", "aliases": ["The Dadra And Nagar Haveli And Daman And Diu", "DNHDD", "Daman", "Silvassa"], "localNames": {"gu": "દમણ અને દીવ"}, "transliterations": ["Daman and Diu"], "primaryLanguages": ["gu", "hi", "en"], "districts": [
        {"name": "Dadra and Nagar Haveli", "lgdCode": "595", "aliases": ["Silvassa"], "localNames": {}, "majorCities": ["Silvassa"]},
        {"name": "Daman", "lgdCode": "594", "aliases": [], "localNames": {}, "majorCities": ["Daman"]},
    ]},
    {"name": "Delhi", "stateCode": "IN-DL", "lgdCode": "07", "regionType": "UT", "aliases": ["NCT of Delhi", "New Delhi", "Delhi NCR"], "localNames": {"hi": "दिल्ली"}, "transliterations": ["Dilli"], "primaryLanguages": ["hi", "en", "pa", "ur"], "districts": [
        {"name": "New Delhi", "lgdCode": "79", "aliases": ["Connaught Place", "Lutyens Delhi"], "localNames": {"hi": "नई दिल्ली"}, "majorCities": ["New Delhi"]},
        {"name": "South", "lgdCode": "83", "aliases": ["South Delhi", "Saket", "Vasant Kunj", "Hauz Khas"], "localNames": {"hi": "दक्षिण दिल्ली"}, "majorCities": ["Saket", "Vasant Kunj"]},
        {"name": "South West", "lgdCode": "84", "aliases": ["South West Delhi", "Dwarka"], "localNames": {"hi": "द्वारका"}, "majorCities": ["Dwarka"]},
        {"name": "East", "lgdCode": "78", "aliases": ["East Delhi", "Mayur Vihar", "Anand Vihar"], "localNames": {"hi": "पूर्वी दिल्ली"}, "majorCities": ["Mayur Vihar", "Anand Vihar"]},
    ]},
    {"name": "Jammu and Kashmir", "stateCode": "IN-JK", "lgdCode": "01", "regionType": "UT", "aliases": ["J&K", "Jammu & Kashmir"], "localNames": {"ur": "جموں و کشمیر", "hi": "जम्मू और कश्मीर"}, "transliterations": ["Jammu Kashmir"], "primaryLanguages": ["ur", "hi", "en"], "districts": [
        {"name": "Srinagar", "lgdCode": "15", "aliases": [], "localNames": {"ur": "سری نگر"}, "majorCities": ["Srinagar"]},
        {"name": "Jammu", "lgdCode": "7", "aliases": [], "localNames": {"hi": "जम्मू"}, "majorCities": ["Jammu"]},
    ]},
    {"name": "Ladakh", "stateCode": "IN-LA", "lgdCode": "37", "regionType": "UT", "aliases": ["LA"], "localNames": {"en": "Ladakh"}, "transliterations": ["Ladakh"], "primaryLanguages": ["en", "hi"], "districts": [
        {"name": "Leh", "lgdCode": "10", "aliases": [], "localNames": {}, "majorCities": ["Leh"]},
        {"name": "Kargil", "lgdCode": "8", "aliases": [], "localNames": {}, "majorCities": ["Kargil"]},
    ]},
    {"name": "Lakshadweep", "stateCode": "IN-LD", "lgdCode": "31", "regionType": "UT", "aliases": ["LD"], "localNames": {"ml": "ലക്ഷദ്വീപ്"}, "transliterations": ["Lakshadweep"], "primaryLanguages": ["ml", "en"], "districts": [
        {"name": "Lakshadweep", "lgdCode": "553", "aliases": ["Kavaratti"], "localNames": {}, "majorCities": ["Kavaratti"]},
    ]},
    {"name": "Puducherry", "stateCode": "IN-PY", "lgdCode": "34", "regionType": "UT", "aliases": ["Pondicherry", "Pondy"], "localNames": {"ta": "புதுச்சேரி"}, "transliterations": ["Pondicherry"], "primaryLanguages": ["ta", "en"], "districts": [
        {"name": "Puducherry", "lgdCode": "600", "aliases": ["Pondicherry", "Auroville"], "localNames": {"ta": "புதுச்சேரி"}, "majorCities": ["Puducherry"]},
        {"name": "Karaikal", "lgdCode": "598", "aliases": [], "localNames": {"ta": "காரைக்கால்"}, "majorCities": ["Karaikal"]},
        {"name": "Mahe", "lgdCode": "599", "aliases": ["Mayyazhi"], "localNames": {"ml": "മാഹി"}, "majorCities": ["Mahe"]},
        {"name": "Yanam", "lgdCode": "601", "aliases": [], "localNames": {"te": "యానాం"}, "majorCities": ["Yanam"]},
    ]},
]

# 16 Required Real Estate Categories mapped to Nesture Journal Category slugs
REAL_ESTATE_CATEGORIES = [
    {"name": "Residential Real Estate", "slug": "residential"},
    {"name": "Commercial Real Estate", "slug": "commercial"},
    {"name": "Property Development", "slug": "development"},
    {"name": "Land and Property", "slug": "development"},
    {"name": "Construction", "slug": "development"},
    {"name": "Infrastructure Development", "slug": "development"},
    {"name": "Real Estate Investment", "slug": "finance"},
    {"name": "Housing Projects", "slug": "residential"},
    {"name": "RERA and Legal Updates", "slug": "legal"},
    {"name": "Government Housing Policies", "slug": "legal"},
    {"name": "Property Market Trends", "slug": "general"},
    {"name": "Realty Technology", "slug": "realty-tech"},
    {"name": "Real Estate Finance", "slug": "finance"},
    {"name": "REITs", "slug": "finance"},
    {"name": "Property Regulations", "slug": "legal"},
    {"name": "Smart Cities and Urban Development", "slug": "realty-tech"},
]


def _norm_geo_name(name: str) -> str:
    return "".join(ch for ch in (name or "").lower() if ch.isalnum())


# Authoritative LGD-code keyed historical names, renames & major towns for precision geo matching
# IMPORTANT: Every LGD key here MUST match the exact lgdCode in lgd_india_data.json.
HISTORICAL_AND_RENAMED_BY_LGD: Dict[str, Dict[str, List[str]]] = {
    "9": {"aliases": ["Leh", "Leh Ladakh"], "majorCities": ["Leh", "Diskit", "Nyoma"]},
    "6": {"aliases": ["Kargil", "Ladakh"], "majorCities": ["Kargil", "Drass", "Zanskar"]},
    "553": {"aliases": ["Lakshadweep", "Kavaratti"], "majorCities": ["Kavaratti", "Agatti", "Minicoy"]},
    "463": {"aliases": ["Daman"], "majorCities": ["Daman", "Nani Daman", "Moti Daman"]},
    "465": {"aliases": ["Dadra & Nagar Haveli", "Silvassa", "DNHDD"], "majorCities": ["Silvassa", "Dadra"]},
    "602": {"aliases": ["South Andaman", "Port Blair", "Sri Vijaya Puram"], "majorCities": ["Port Blair", "Sri Vijaya Puram"]},
    "469": {"aliases": ["Sambhajinagar", "Aurangabad"], "majorCities": ["Chhatrapati Sambhajinagar", "Aurangabad", "Waluj", "Shendra"]},
    "466": {"aliases": ["Ahmednagar"], "majorCities": ["Ahilyanagar", "Ahmednagar", "Shirdi"]},
    "488": {"aliases": ["Osmanabad"], "majorCities": ["Dharashiv", "Osmanabad", "Tuljapur"]},
    "631": {"aliases": ["Ramanagara", "Bangalore South"], "majorCities": ["Ramanagara", "Bidadi", "Kanakapura"]},
    "525": {"aliases": ["Bangalore", "Bengaluru"], "majorCities": ["Bengaluru", "Whitefield", "Electronic City", "Yelahanka"]},
    "526": {"aliases": ["Bangalore Rural"], "majorCities": ["Devanahalli", "Doddaballapura", "Hoskote", "Nelamangala"]},
    "293": {"aliases": ["Karimganj"], "majorCities": ["Sribhumi", "Karimganj", "Badarpur"]},
    "120": {"aliases": ["Allahabad"], "majorCities": ["Prayagraj", "Allahabad", "Naini"]},
    "409": {"aliases": ["Hoshangabad"], "majorCities": ["Narmadapuram", "Hoshangabad", "Itarsi"]},
    "140": {"aliases": ["Faizabad"], "majorCities": ["Ayodhya", "Faizabad"]},
    "144": {"aliases": ["Noida", "Greater Noida", "Jewar", "Yamuna Expressway", "YEIDA"], "majorCities": ["Noida", "Greater Noida", "Jewar", "Dadri"]},
    "79": {"aliases": ["New Delhi", "Connaught Place", "Lutyens Delhi"], "majorCities": ["New Delhi"]},
    "78": {"aliases": ["East Delhi", "Mayur Vihar", "Anand Vihar"], "majorCities": ["Mayur Vihar", "Anand Vihar"]},
    "83": {"aliases": ["South Delhi", "Saket", "Vasant Kunj", "Hauz Khas"], "majorCities": ["Saket", "Vasant Kunj"]},
    "84": {"aliases": ["South West Delhi", "Dwarka"], "majorCities": ["Dwarka"]},
    "671": {"aliases": ["Shahdara Delhi"], "majorCities": ["Shahdara", "Dilshad Garden", "Vivek Vihar"]},
    "599": {"aliases": ["Mayyazhi"], "majorCities": ["Mahe"]},
    "601": {"aliases": ["Yanam"], "majorCities": ["Yanam"]},
    "778": {"aliases": ["Jodhpur Rural"], "majorCities": ["Jodhpur Gramin", "Bilara"]},
    "783": {"aliases": ["Jaipur Rural"], "majorCities": ["Jaipur Gramin", "Chomu", "Shahpura"]},
    "44": {"aliases": [], "majorCities": ["Chandigarh", "Manimajra"]},
    "62": {"aliases": ["Gurgaon", "Millennium City", "Cyber City", "Dwarka Expressway"], "majorCities": ["Gurugram", "Gurgaon", "Sohna", "Manesar"]},
    "604": {"aliases": ["Mewat"], "majorCities": ["Nuh", "Taoru"]},
    "315": {"aliases": ["Calcutta"], "majorCities": ["Kolkata", "Salt Lake"]},
    "303": {"aliases": ["Rajarhat", "New Town Kolkata", "New Town"], "majorCities": ["Rajarhat", "Barasat", "Bidhannagar", "Dum Dum", "New Town"]},
    "304": {"aliases": ["Sagar Island", "Diamond Harbour"], "majorCities": ["Alipore", "Baruipur", "Sagar Island", "Diamond Harbour"]},
    "752": {"aliases": ["Tirupati", "Tirupathi"], "majorCities": ["Tirupati", "Srikalahasti", "Renigunta"]},
    "749": {"aliases": ["Vijayawada"], "majorCities": ["Vijayawada", "Nandigama", "Jaggayyapeta"]},
    "569": {"aliases": ["Kovai"], "majorCities": ["Coimbatore", "Pollachi", "Mettupalayam", "Valparai", "Sulur", "Kinathukadavu"]},
    "572": {"aliases": [], "majorCities": ["Dindigul", "Palani", "Kodaikanal", "Oddanchatram", "Vedasandur", "Nilakottai"]},
    "577": {"aliases": ["Hosur"], "majorCities": ["Hosur", "Krishnagiri", "Denkanikottai"]},
    "189": {"aliases": ["Aurangabad Bihar"], "majorCities": ["Aurangabad", "Daudnagar"]},
    "15": {"aliases": ["Bilaspur HP"], "majorCities": ["Bilaspur", "Ghumarwin"]},
    "375": {"aliases": ["Bilaspur CG"], "majorCities": ["Bilaspur", "Takhatpur"]},
    "174": {"aliases": ["Pratapgarh UP"], "majorCities": ["Pratapgarh", "Kunda"]},
    "629": {"aliases": ["Pratapgarh RJ"], "majorCities": ["Pratapgarh", "Chhoti Sadri"]},
}


def seed_india_geography(db: Session, include_diff: bool = False) -> Dict[str, Any]:
    """Upsert all Indian States, Union Territories, and official LGD Districts into PostgreSQL.
    Derives counts from the verified LGD dataset (`lgd_india_data.json`), records snapshot date,
    builds a difference report (new/renamed/inactive/missing LGD), and logs into GeoImportLog.
    """
    from pathlib import Path
    from app.db.models import GeoImportLog

    lgd_path = Path(__file__).resolve().parent / "lgd_india_data.json"
    lgd_payload = json.loads(lgd_path.read_text(encoding="utf-8"))
    snapshot_observed_on = lgd_payload.get("snapshotObservedOn", "unknown")

    # Build enrichment lookup from INDIA_STATES_AND_UTS
    state_meta: Dict[str, Dict] = {}
    dist_meta: Dict[str, Dict] = {}
    for st in INDIA_STATES_AND_UTS:
        state_meta[_norm_geo_name(st["name"])] = st
        for al in st.get("aliases", []):
            state_meta[_norm_geo_name(al)] = st
        for d in st.get("districts", []):
            dist_meta[_norm_geo_name(d["name"])] = d
            for al in d.get("aliases", []):
                dist_meta[_norm_geo_name(al)] = d

    states_added = 0
    states_updated = 0
    districts_added = 0
    districts_updated = 0
    new_districts: List[Dict[str, str]] = []
    renamed_districts: List[Dict[str, str]] = []
    inactive_districts: List[Dict[str, str]] = []
    missing_lgd_codes: List[str] = []

    now = datetime.now(timezone.utc)
    state_by_lgd: Dict[str, GeoState] = {}
    active_state_codes = set()
    active_dist_codes = set()

    for st in lgd_payload.get("states", []):
        lgd_code = str(st["lgdStateCode"]).strip()
        active_state_codes.add(lgd_code)
        meta = state_meta.get(_norm_geo_name(st["name"]), {})
        canonical_name = meta.get("name") or st["name"]
        state_code = meta.get("stateCode") or f"IN-{lgd_code}"
        region_type = st.get("regionType") or meta.get("regionType") or "STATE"

        state_obj = (
            db.query(GeoState)
            .filter((GeoState.lgdCode == lgd_code) | (GeoState.stateCode == state_code))
            .first()
        )
        if not state_obj:
            state_obj = GeoState(
                name=canonical_name,
                stateCode=state_code,
                lgdCode=lgd_code,
                regionType=region_type,
                aliases=json.dumps(meta.get("aliases", [])),
                localNames=json.dumps(meta.get("localNames", {}), ensure_ascii=False),
                transliterations=json.dumps(meta.get("transliterations", [])),
                primaryLanguages=json.dumps(meta.get("primaryLanguages", ["en"])),
                isActive=True,
                lastVerifiedAt=now,
            )
            db.add(state_obj)
            db.flush()
            states_added += 1
        else:
            state_obj.name = canonical_name
            state_obj.stateCode = state_code
            state_obj.lgdCode = lgd_code
            state_obj.regionType = region_type
            state_obj.aliases = json.dumps(meta.get("aliases", []))
            state_obj.localNames = json.dumps(meta.get("localNames", {}), ensure_ascii=False)
            state_obj.transliterations = json.dumps(meta.get("transliterations", []))
            state_obj.primaryLanguages = json.dumps(meta.get("primaryLanguages", ["en"]))
            state_obj.isActive = True
            state_obj.lastVerifiedAt = now
            states_updated += 1
        state_by_lgd[lgd_code] = state_obj

    for dist in lgd_payload.get("districts", []):
        dc = str(dist.get("lgdCode") or "").strip()
        if not dc:
            missing_lgd_codes.append(str(dist.get("name")))
            continue
        sc = str(dist["lgdStateCode"]).strip()
        parent_state = state_by_lgd.get(sc)
        if not parent_state:
            continue
        active_dist_codes.add(dc)
        dmeta = dist_meta.get(_norm_geo_name(dist["name"]), {})
        extra_lgd = HISTORICAL_AND_RENAMED_BY_LGD.get(dc, {})
        merged_aliases = list(dict.fromkeys((dmeta.get("aliases") or []) + extra_lgd.get("aliases", [])))
        merged_cities = list(dict.fromkeys((dmeta.get("majorCities") or []) + extra_lgd.get("majorCities", [])))
        d_name = dist["name"]

        by_code = db.query(GeoDistrict).filter(GeoDistrict.lgdCode == dc).first()
        by_name = (
            db.query(GeoDistrict)
            .filter(GeoDistrict.stateId == parent_state.id, GeoDistrict.name == d_name)
            .first()
        )
        if by_code and by_name and by_code.id != by_name.id:
            from app.db.models import DiscoveryQuery, RawNewsItem
            db.query(RawNewsItem).filter(RawNewsItem.districtId == by_name.id).update(
                {"districtId": by_code.id}, synchronize_session=False
            )
            db.query(DiscoveryQuery).filter(DiscoveryQuery.districtId == by_name.id).update(
                {"districtId": by_code.id}, synchronize_session=False
            )
            db.delete(by_name)
            db.flush()

        dist_obj = by_code or by_name
        if not dist_obj:
            dist_obj = GeoDistrict(
                stateId=parent_state.id,
                name=d_name,
                lgdCode=dc,
                aliases=json.dumps(merged_aliases),
                localNames=json.dumps(dmeta.get("localNames", {}), ensure_ascii=False),
                transliterations=json.dumps(dmeta.get("transliterations", [])),
                majorCities=json.dumps(merged_cities),
                scanStatus="NOT_MAPPED",
                isActive=True,
                lastVerifiedAt=now,
            )
            db.add(dist_obj)
            districts_added += 1
            new_districts.append({"lgdCode": dc, "name": d_name, "state": parent_state.name})
        else:
            if dist_obj.name.strip().lower() != d_name.strip().lower():
                renamed_districts.append({"lgdCode": dc, "oldName": dist_obj.name, "newName": d_name})
            dist_obj.stateId = parent_state.id
            dist_obj.name = d_name
            dist_obj.lgdCode = dc
            dist_obj.aliases = json.dumps(merged_aliases)
            dist_obj.localNames = json.dumps(dmeta.get("localNames", {}), ensure_ascii=False)
            dist_obj.transliterations = json.dumps(dmeta.get("transliterations", []))
            dist_obj.majorCities = json.dumps(merged_cities)
            dist_obj.isActive = True
            dist_obj.lastVerifiedAt = now
            districts_updated += 1

    # Record & deactivate districts not in current official LGD codes (preserving historical data)
    to_deactivate = db.query(GeoDistrict).filter(
        GeoDistrict.isActive == True, ~GeoDistrict.lgdCode.in_(active_dist_codes)  # noqa: E712
    ).all()
    for td in to_deactivate:
        inactive_districts.append({"lgdCode": td.lgdCode, "name": td.name})
        td.isActive = False
    db.query(GeoState).filter(~GeoState.lgdCode.in_(active_state_codes)).update(
        {"isActive": False}, synchronize_session=False
    )

    diff_report = {
        "snapshotObservedOn": snapshot_observed_on,
        "states": states_added + states_updated,
        "districts": districts_added + districts_updated,
        "districtsAdded": districts_added,
        "districtsUpdated": districts_updated,
        "newDistricts": new_districts,
        "renamedDistricts": renamed_districts,
        "inactiveDistricts": inactive_districts,
        "missingLgdCodes": missing_lgd_codes,
    }
    db.add(
        GeoImportLog(
            importType="LGD_SYNC",
            status="COMPLETED",
            details=json.dumps(diff_report),
            statesAdded=states_added,
            statesUpdated=states_updated,
            districtsAdded=districts_added,
            districtsUpdated=districts_updated,
        )
    )
    db.commit()
    if include_diff:
        return diff_report
    return {"states": states_added + states_updated, "districts": districts_added + districts_updated}
