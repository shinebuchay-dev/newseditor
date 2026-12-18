import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/database';

const firebaseConfig = {
    apiKey: "AIzaSyDbe_49-6i4ob5M2HdG8f7nE9Xr7z2q0cA",
    authDomain: "deft-striker-409619.firebaseapp.com",
    projectId: "deft-striker-409619",
    storageBucket: "deft-striker-409619.firebasestorage.app",
    messagingSenderId: "1073483351130",
    appId: "1:1073483351130:web:ea7bf7c3d53dadba5a8463",
    measurementId: "G-DFM6GNM3NX",
    databaseURL: "https://deft-striker-409619-default-rtdb.asia-southeast1.firebasedatabase.app"
};

// Initialize only once
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const db = firebase.database();
export const activeTemplates = {
    mm: "သတင်းအပြည့်အစုံဖတ်ရန် - \n\nကျွန်တော်တို့ရဲ့ သတင်းတွေကို\nTikTok - https://shinebuchay.com\nTelegram - https://t.me/shinebuchay\nYouTube - https://www.youtube.com/@shinebuchay\nတို့မှာလည်း စောင့်ကြည့်နိုင်ပါတယ်။ ",
    en: "Full News - \nTelegram - https://t.me/shinebuchay\nYouTube - https://www.youtube.com/@shinebuchay"
};

export default firebase;
