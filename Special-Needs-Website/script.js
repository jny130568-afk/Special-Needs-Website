let currentFontSize = parseInt(localStorage.getItem("fontSize")) || 18;
let readingGuideActive = false;
let blindModeActive = false;
let lastSpokenElement = null;
let cameraStream = null;
let map;

// قاعدة بيانات المراكز المهيأة
const centersData = [
    {
        name: "مركز الأمل للتأهيل والعلاج الطبيعي",
        city: "القاهرة",
        specialty: "إعاقات حركية وعلاج طبيعي",
        features: "منحدرات كراسي متحركة، مصاعد صوتية، مواقف مخصصة",
        lat: 30.0444,
        lng: 31.2357
    },
    {
        name: "أكاديمية النور للصم وضعاف السمع",
        city: "الإسكندرية",
        specialty: "تأهيل سمعي ولغة إشارة",
        features: "مترجمو لغة إشارة، شاشات تنبيه بصرية",
        lat: 31.2001,
        lng: 29.9187
    },
    {
        name: "مؤسسة البصيرة للمكفوفين",
        city: "الجيزة",
        specialty: "تأهيل بصري وتقنيات ناطقة",
        features: "مكتبة بطريقة برايل، مسارات أرضية للمكفوفين",
        lat: 30.0131,
        lng: 31.2089
    },
    {
        name: "مركز خطوة لتنمية المهارات والتخاطب",
        city: "المنصورة",
        specialty: "صعوبات تعلم وتوحد وتخاطب",
        features: "غرف حسية هادئة، أخصائيو نطق وتخاطب",
        lat: 31.0409,
        lng: 31.3785
    }
];

// تهيئة الموقع عند التحميل
window.onload = function() {
    document.body.style.fontSize = currentFontSize + "px";
    if (localStorage.getItem("highContrast") === "true") {
        document.body.classList.add("high-contrast");
    }
    if (localStorage.getItem("dyslexiaMode") === "true") {
        document.body.classList.add("dyslexia-mode");
    }
    loadMedicalID();
    initMap();
    renderCenters(centersData);
    renderRequests();
};

// ==========================================
// 1. نظام الطوارئ والبطاقة الطبية (SOS)
// ==========================================

function saveMedicalID(event) {
    event.preventDefault();
    const medData = {
        name: document.getElementById("med-name").value,
        condition: document.getElementById("med-condition").value,
        phone: document.getElementById("med-phone").value,
        notes: document.getElementById("med-notes").value || "لا توجد ملاحظات إضافية"
    };
    localStorage.setItem("hemamMedicalID", JSON.stringify(medData));
    
    const msg = "تم حفظ بطاقتك الطبية بنجاح وستظهر تلقائياً عند الضغط على زر الطوارئ.";
    document.getElementById("med-feedback").style.color = "green";
    document.getElementById("med-feedback").style.fontWeight = "bold";
    document.getElementById("med-feedback").innerText = msg;
    speakPhrase(msg);
}

function loadMedicalID() {
    const saved = JSON.parse(localStorage.getItem("hemamMedicalID"));
    if (saved) {
        document.getElementById("med-name").value = saved.name;
        document.getElementById("med-condition").value = saved.condition;
        document.getElementById("med-phone").value = saved.phone;
        document.getElementById("med-notes").value = saved.notes;
    }
}

function triggerSOS() {
    const modal = document.getElementById("sos-modal");
    const detailsBox = document.getElementById("sos-card-details");
    const saved = JSON.parse(localStorage.getItem("hemamMedicalID"));

    if (saved) {
        detailsBox.innerHTML = `
            <p><strong>الاسم:</strong> ${saved.name}</p>
            <p><strong>الحالة الصحية:</strong> ${saved.condition}</p>
            <p><strong>رقم الطوارئ للاتصال:</strong> <a href="tel:${saved.phone}">${saved.phone}</a></p>
            <p><strong>ملاحظات طبية:</strong> ${saved.notes}</p>
        `;
    } else {
        detailsBox.innerHTML = `<p>لم يتم تسجيل بطاقة طبية بعد. يرجى مساعدة حامل هذا الجهاز في الوصول لأقرب مركز طبي.</p>`;
    }

    modal.style.display = "flex";
    repeatSOSVoice();
}

function repeatSOSVoice() {
    const saved = JSON.parse(localStorage.getItem("hemamMedicalID"));
    let emergencySpeech = "تنبيه طوارئ! أنا من ذوي الاحتياجات الخاصة وأحتاج إلى مساعدة فورية. ";
    if (saved) {
        emergencySpeech += `اسمي ${saved.name}، وحالتي الصحية هي ${saved.condition}. يرجى الاتصال برقم الطوارئ الظاهر على الشاشة.`;
    }
    speakPhrase(emergencySpeech);
}

function closeSOS() {
    document.getElementById("sos-modal").style.display = "none";
    stopSpeaking();
}

// ==========================================
// 2. محوّل النصوص إلى طريقة برايل (Braille)
// ==========================================

const brailleMap = {
    "ا": "⠁", "أ": "⠌", "إ": "⠨", "آ": "⠜", "ب": "⠃", "ت": "⠞", "ث": "⠹",
    "ج": "⠚", "ح": "⠱", "خ": "⠭", "د": "⠙", "ذ": "⠮", "ر": "⠗", "ز": "⠵",
    "س": "⠎", "ش": "⠩", "ص": "⠯", "ض": "⠫", "ط": "⠾", "ظ": "⠿", "ع": "⠷",
    "غ": "⠣", "ف": "⠋", "ق": "⠟", "ك": "⠅", "ل": "⠇", "م": "⠍", "ن": "⠝",
    "ه": "⠓", "ة": "⠡", "و": "⠺", "ي": "⠊", "ى": "⠕", " ": "   "
};

function convertToBraille() {
    const input = document.getElementById("braille-input").value;
    const output = document.getElementById("braille-output");
    if (input.trim() === "") {
        output.innerText = "⠿ ⠿ ⠿";
        return;
    }
    let result = "";
    for (let char of input) {
        result += brailleMap[char] || char;
    }
    output.innerText = result;
}

// ==========================================
// 3. ميزات المكفوفين وضعاف البصر (Blind Mode)
// ==========================================

function toggleBlindMode() {
    blindModeActive = !blindModeActive;
    const btn = document.getElementById("blind-mode-btn");
    
    if (blindModeActive) {
        btn.classList.add("active-mode");
        speakPhrase("تم تفعيل وضع المكفوفين. مرر إصبعك أو الفأرة على أي عنصر لسماع محتواه، أو اضغط حرف E للطوارئ.");
    } else {
        btn.classList.remove("active-mode");
        if (lastSpokenElement) lastSpokenElement.classList.remove("blind-highlight");
        speakPhrase("تم إيقاف وضع المكفوفين.");
    }
}

document.addEventListener("mouseover", function(e) {
    if (!blindModeActive) return;
    const target = e.target;
    const readableTags = ["BUTTON", "A", "H1", "H2", "H3", "P", "LABEL", "LI"];
    
    if (readableTags.includes(target.tagName) && target !== lastSpokenElement) {
        if (lastSpokenElement) lastSpokenElement.classList.remove("blind-highlight");
        target.classList.add("blind-highlight");
        lastSpokenElement = target;

        let prefix = "";
        if (target.tagName === "BUTTON") prefix = "زر: ";
        if (target.tagName === "A") prefix = "رابط: ";
        if (target.tagName.startsWith("H")) prefix = "عنوان: ";

        const text = target.getAttribute("aria-label") || target.innerText;
        speakPhrase(prefix + text);
    }
});

document.addEventListener("keydown", function(e) {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;

    if (e.key === "1") {
        window.location.href = "#blind-tools";
        speakPhrase("قسم مساعد المكفوفين");
    } else if (e.key === "2") {
        window.location.href = "#braille-tool";
        speakPhrase("مترجم طريقة برايل");
    } else if (e.key === "3") {
        window.location.href = "#directory";
        speakPhrase("دليل المراكز والخريطة");
    } else if (e.key === "4") {
        window.location.href = "#contact";
        speakPhrase("نموذج طلب المساعدة");
    } else if (e.key.toLowerCase() === "e") {
        triggerSOS();
    } else if (e.key.toLowerCase() === "s") {
        stopSpeaking();
    }
});

async function startSmartCamera() {
    const video = document.getElementById("blind-video");
    const container = document.getElementById("camera-container");
    const resultText = document.getElementById("camera-result");

    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        video.srcObject = cameraStream;
        container.style.display = "block";
        const msg = "تم تشغيل الكاميرا. اضغط في أي مكان على شاشة الفيديو لسماع درجة الإضاءة واللون أمامك.";
        resultText.innerText = msg;
        speakPhrase(msg);
    } catch (err) {
        const errMsg = "تعذر الوصول إلى الكاميرا. يرجى السماح للمتصفح باستخدام الكاميرا.";
        alert(errMsg);
        speakPhrase(errMsg);
    }
}

function stopSmartCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }
    document.getElementById("camera-container").style.display = "none";
    speakPhrase("تم إغلاق الكاميرا.");
}

function analyzeFrame() {
    const video = document.getElementById("blind-video");
    const canvas = document.getElementById("blind-canvas");
    const resultText = document.getElementById("camera-result");
    const ctx = canvas.getContext("2d");

    canvas.width = 100;
    canvas.height = 100;
    ctx.drawImage(video, 0, 0, 100, 100);

    const frameData = ctx.getImageData(0, 0, 100, 100).data;
    let r = 0, g = 0, b = 0;
    const totalPixels = frameData.length / 4;

    for (let i = 0; i < frameData.length; i += 4) {
        r += frameData[i];
        g += frameData[i + 1];
        b += frameData[i + 2];
    }

    r = Math.round(r / totalPixels);
    g = Math.round(g / totalPixels);
    b = Math.round(b / totalPixels);

    const brightness = (r + g + b) / 3;
    let lightStatus = "إضاءة متوسطة";
    if (brightness < 60) lightStatus = "المكان مظلم أو الإضاءة ضعيفة جداً";
    else if (brightness > 190) lightStatus = "الإضاءة ساطعة جداً";

    let colorName = "رمادي أو محايد";
    if (r > g + 40 && r > b + 40) colorName = "أحمر أو برتقالي";
    else if (g > r + 30 && g > b + 30) colorName = "أخضر";
    else if (b > r + 30 && b > g + 30) colorName = "أزرق";
    else if (r > 180 && g > 180 && b < 100) colorName = "أصفر";
    else if (brightness > 210) colorName = "أبيض";
    else if (brightness < 45) colorName = "أسود";

    const report = `النتيجة: ${lightStatus}، واللون السائد أمام الكاميرا هو ${colorName}.`;
    resultText.innerText = report;
    speakPhrase(report);
}

// ==========================================
// 4. باقي وظائف المنصة
// ==========================================

function initMap() {
    map = L.map('map').setView([30.5, 31.0], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    }).addTo(map);

    centersData.forEach(center => {
        L.marker([center.lat, center.lng])
            .addTo(map)
            .bindPopup(`<b>${center.name}</b><br>${center.city} - ${center.specialty}`);
    });
}

function focusOnMap(lat, lng) {
    map.setView([lat, lng], 14);
    document.getElementById("map").scrollIntoView({ behavior: "smooth" });
}

function changeFontSize(step) {
    currentFontSize += step;
    if (currentFontSize < 14) currentFontSize = 14;
    if (currentFontSize > 28) currentFontSize = 28;
    document.body.style.fontSize = currentFontSize + "px";
    localStorage.setItem("fontSize", currentFontSize);
}

function toggleContrast() {
    document.body.classList.remove("dyslexia-mode");
    localStorage.setItem("dyslexiaMode", false);
    document.body.classList.toggle("high-contrast");
    localStorage.setItem("highContrast", document.body.classList.contains("high-contrast"));
}

function toggleDyslexia() {
    document.body.classList.remove("high-contrast");
    localStorage.setItem("highContrast", false);
    document.body.classList.toggle("dyslexia-mode");
    localStorage.setItem("dyslexiaMode", document.body.classList.contains("dyslexia-mode"));
}

function toggleReadingGuide() {
    const guide = document.getElementById("reading-guide");
    readingGuideActive = !readingGuideActive;
    guide.style.display = readingGuideActive ? "block" : "none";
}

document.addEventListener("mousemove", function(e) {
    if (readingGuideActive) {
        const guide = document.getElementById("reading-guide");
        guide.style.top = (e.clientY - 17) + "px";
    }
});

function speakPhrase(phrase) {
    stopSpeaking();
    const speech = new SpeechSynthesisUtterance(phrase);
    speech.lang = "ar-SA";
    window.speechSynthesis.speak(speech);
}

function speakPage() {
    stopSpeaking();
    const content = document.getElementById("main-content").innerText;
    const speech = new SpeechSynthesisUtterance(content);
    speech.lang = "ar-SA";
    window.speechSynthesis.speak(speech);
}

function speakCustomText() {
    stopSpeaking();
    const text = document.getElementById("text-to-speak").value;
    if (text.trim() === "") {
        alert("يرجى كتابة نص أولاً.");
        return;
    }
    speakPhrase(text);
}

function stopSpeaking() {
    window.speechSynthesis.cancel();
}

function startVoiceNavigation() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert("متصفحك لا يدعم التعرف على الصوت. يُفضل استخدام Google Chrome.");
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "ar-SA";
    recognition.start();

    recognition.onresult = function(event) {
        const command = event.results[0][0].transcript;
        if (command.includes("طوارئ") || command.includes("نجدة")) triggerSOS();
        else if (command.includes("مكفوفين")) window.location.href = "#blind-tools";
        else if (command.includes("برايل")) window.location.href = "#braille-tool";
        else if (command.includes("المراكز") || command.includes("خريطة")) window.location.href = "#directory";
        else if (command.includes("تواصل") || command.includes("مساعدة")) window.location.href = "#contact";
        else if (command.includes("تكبير")) changeFontSize(4);
        else if (command.includes("تباين")) toggleContrast();
        else document.getElementById("text-to-speak").value = command;
    };
}

const signDictionary = {
    "ا": "☝️", "أ": "☝️", "ب": "✋", "ت": "✌️", "ث": "🤟",
    "ج": "👌", "ح": "🤏", "خ": "✊", "د": "👆", "ر": "🤞",
    "س": "🖐️", "ش": "🖖", "ص": "👊", "ع": "🤙", "ف": "👌",
    "ق": "🤏", "ك": "✋", "ل": "👆", "م": "✊", "ن": "👇",
    "ه": "⭕", "و": "👍", "ي": "🤙"
};

function translateToSign() {
    const input = document.getElementById("sign-input").value;
    const output = document.getElementById("sign-output");
    output.innerHTML = "";

    for (let char of input) {
        if (char === " ") continue;
        const symbol = signDictionary[char] || "🤲";
        output.innerHTML += `
            <div class="sign-card">
                <span class="emoji">${symbol}</span>
                <span class="char">${char}</span>
            </div>
        `;
    }
}

function renderCenters(list) {
    const container = document.getElementById("centers-list");
    container.innerHTML = "";

    if (list.length === 0) {
        container.innerHTML = "<p>لا توجد مراكز مطابقة لبحثك.</p>";
        return;
    }

    list.forEach(center => {
        container.innerHTML += `
            <article class="card">
                <span class="badge">📍 ${center.city}</span>
                <h3>${center.name}</h3>
                <p><strong>التخصص:</strong> ${center.specialty}</p>
                <p><strong>التجهيزات:</strong> ${center.features}</p>
                <button class="btn btn-small" onclick="focusOnMap(${center.lat}, ${center.lng})">عرض على الخريطة 🗺️</button>
            </article>
        `;
    });
}

function filterCenters() {
    const query = document.getElementById("center-search").value.toLowerCase();
    const filtered = centersData.filter(center => 
        center.name.toLowerCase().includes(query) ||
        center.city.toLowerCase().includes(query) ||
        center.specialty.toLowerCase().includes(query)
    );
    renderCenters(filtered);
}

function submitForm(event) {
    event.preventDefault();
    const name = document.getElementById("name").value;
    const needType = document.getElementById("need-type").value;
    const message = document.getElementById("message").value;

    const newRequest = {
        id: "REQ-" + Math.floor(1000 + Math.random() * 9000),
        name: name,
        type: needType,
        message: message,
        date: new Date().toLocaleDateString("ar-EG"),
        status: "قيد المراجعة"
    };

    const requests = JSON.parse(localStorage.getItem("hemamRequests")) || [];
    requests.push(newRequest);
    localStorage.setItem("hemamRequests", JSON.stringify(requests));

    const feedback = document.getElementById("form-feedback");
    feedback.style.color = "green";
    feedback.style.fontWeight = "bold";
    const msg = `شكراً لك يا ${name}، تم تسجيل طلبك برقم ${newRequest.id} بنجاح.`;
    feedback.innerText = msg;
    speakPhrase(msg);
    
    event.target.reset();
    renderRequests();
}

function renderRequests() {
    const requests = JSON.parse(localStorage.getItem("hemamRequests")) || [];
    const tbody = document.getElementById("requests-body");
    tbody.innerHTML = "";

    if (requests.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">لا توجد طلبات مسجلة حتى الآن.</td></tr>`;
        return;
    }

    requests.forEach((req, index) => {
        tbody.innerHTML += `
            <tr>
                <td><strong>${req.id}</strong></td>
                <td>${req.name}</td>
                <td>${req.type}</td>
                <td>${req.date}</td>
                <td><span class="status-badge">${req.status}</span></td>
                <td><button class="btn-danger" onclick="deleteRequest(${index})">إلغاء</button></td>
            </tr>
        `;
    });
}

function deleteRequest(index) {
    const requests = JSON.parse(localStorage.getItem("hemamRequests")) || [];
    requests.splice(index, 1);
    localStorage.setItem("hemamRequests", JSON.stringify(requests));
    renderRequests();
    speakPhrase("تم إلغاء الطلب.");
}