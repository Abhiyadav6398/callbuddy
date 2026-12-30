const SUPABASE_URL = "https://zrbuctqzpfcvgjkahiyg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_W4INR_NG53-E80555dGzeQ_U4AR79j6";

const ZEGO_APP_ID = 1369852799;
const ZEGO_SERVER_SECRET = "8abd11a4ea0d237cd144a969aea4745d";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const authScreen = document.getElementById("authScreen");
const profileScreen = document.getElementById("profileScreen");
const appScreen = document.getElementById("appScreen");

const googleLoginBtn = document.getElementById("googleLoginBtn");
const authMsg = document.getElementById("authMsg");

const profileForm = document.getElementById("profileForm");
const profileNameInput = document.getElementById("profileName");
const profileAgeInput = document.getElementById("profileAge");
const profileGenderInput = document.getElementById("profileGender");
const profileCountryInput = document.getElementById("profileCountry");
const profileCityInput = document.getElementById("profileCity");
const profileMsg = document.getElementById("profileMsg");
const genderButtons = document.querySelectorAll(".gender-btn");

const userSummaryEl = document.getElementById("userSummary");
const editProfileBtn = document.getElementById("editProfileBtn");
const logoutBtn = document.getElementById("logoutBtn");

const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");
const localTag = document.getElementById("localTag");
const remoteTag = document.getElementById("remoteTag");

const messagesEl = document.getElementById("messages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");

const startBtn = document.getElementById("startBtn");
const nextBtn = document.getElementById("nextBtn");
const muteBtn = document.getElementById("muteBtn");
const camBtn = document.getElementById("camBtn");
const flipCamBtn = document.getElementById("flipCamBtn");
const stopBtn = document.getElementById("stopBtn");

let currentUser = null;
let userProfile = null;
let zg = null;
let localStream = null;
let currentRoomId = null;
let remoteStreamId = null;
let chatChannel = null;
let ZegoExpressEngineRef = null;

let isMicOn = true;
let isCamOn = true;
let facingMode = "user";

function formatErr(err) {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (err.message) return err.message;
  if (err.msg) return err.msg;
  if (err.code !== undefined) return `Code ${err.code}`;
  try {
    const s = JSON.stringify(err);
    return s && s !== "{}" ? s : String(err);
  } catch (_) {
    return String(err);
  }
}

function formatProfileLabel(profile) {
  if (!profile) return "User";
  const parts = [profile.name];
  if (profile.age) parts.push(profile.age);
  if (profile.gender) parts.push(profile.gender);
  if (profile.country) parts.push(profile.country);
  if (profile.city) parts.push(profile.city);
  return parts.join(" • ");
}

function selectGenderUI(gender) {
  profileGenderInput.value = gender || "";
  genderButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.gender === gender);
  });
}

genderButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectGenderUI(btn.dataset.gender);
  });
});

function getSavedProfile(user) {
  const localRaw = localStorage.getItem(`cb_profile_${user?.id}`);
  if (localRaw) {
    try {
      const p = JSON.parse(localRaw);
      if (p?.name && p?.age && p?.gender) return p;
    } catch (_) {}
  }
  const meta = user?.user_metadata || {};
  if (meta.display_name && meta.age && meta.gender) {
    return {
      name: meta.display_name,
      age: meta.age,
      gender: meta.gender,
      country: meta.country || "India",
      city: meta.city || ""
    };
  }
  return null;
}

function openProfileScreen(user, existing) {
  authScreen.classList.add("hidden");
  appScreen.classList.add("hidden");
  profileScreen.classList.remove("hidden");

  const defaultName =
    existing?.name ||
    user?.user_metadata?.full_name ||
    (user?.email || "").split("@")[0];

  profileNameInput.value = defaultName || "";
  profileAgeInput.value = existing?.age || "";
  profileCountryInput.value = existing?.country || "India";
  profileCityInput.value = existing?.city || "";
  selectGenderUI(existing?.gender || "");
  profileMsg.textContent = "";
}

function openAppScreen() {
  authScreen.classList.add("hidden");
  profileScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");

  const label = formatProfileLabel(userProfile);
  userSummaryEl.textContent = label;
  localTag.textContent = `You • ${label}`;
}

function addMessage(text) {
  const div = document.createElement("div");
  div.className = "msg";
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addReactionMessage(sender, emoji) {
  const div = document.createElement("div");
  div.className = "msg reaction-msg";
  div.textContent = `${sender}: ${emoji}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function updateControlButtons() {
  muteBtn.textContent = isMicOn ? "Mic On" : "Mic Muted";
  muteBtn.classList.toggle("off", !isMicOn);
  camBtn.textContent = isCamOn ? "Cam On" : "Cam Off";
  camBtn.classList.toggle("off", !isCamOn);
}

function setCallControlsActive(active) {
  startBtn.disabled = active;
  nextBtn.disabled = !active;
  muteBtn.disabled = !active;
  camBtn.disabled = !active;
  flipCamBtn.disabled = !active;
  stopBtn.disabled = !active;
}

function setAuthUI(session) {
  if (session?.user) {
    currentUser = session.user;
    const saved = getSavedProfile(currentUser);
    userProfile = saved;
    if (saved) {
      openAppScreen();
    } else {
      openProfileScreen(currentUser, null);
    }
  } else {
    currentUser = null;
    userProfile = null;
    profileScreen.classList.add("hidden");
    appScreen.classList.add("hidden");
    authScreen.classList.remove("hidden");
  }
}

googleLoginBtn.addEventListener("click", async () => {
  authMsg.textContent = "";
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin }
  });
  if (error) authMsg.textContent = formatErr(error);
});

profileForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = profileNameInput.value.trim();
  const age = Number(profileAgeInput.value);
  const gender = profileGenderInput.value;
  const country = profileCountryInput.value || "India";
  const city = profileCityInput.value.trim();

  if (!name) {
    profileMsg.textContent = "Naam daalna zaroori hai.";
    return;
  }
  if (!age || age < 18 || age > 99) {
    profileMsg.textContent = "Age 18 se 99 ke beech honi chahiye.";
    return;
  }
  if (!gender) {
    profileMsg.textContent = "Male, Female ya Other choose karo.";
    return;
  }

  userProfile = { name, age, gender, country, city };
  localStorage.setItem(`cb_profile_${currentUser.id}`, JSON.stringify(userProfile));

  const { error } = await supabaseClient.auth.updateUser({
    data: {
      display_name: name,
      age,
      gender,
      country,
      city
    }
  });
  if (error) {
    profileMsg.textContent = `Saved locally (${formatErr(error)})`;
  }

  openAppScreen();
});

editProfileBtn.addEventListener("click", () => {
  if (!currentUser) return;
  openProfileScreen(currentUser, userProfile);
});

logoutBtn.addEventListener("click", async () => {
  await stopCall();
  await supabaseClient.auth.signOut();
  setAuthUI(null);
});

async function initCamera() {
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop());
    localStream = null;
  }
  localStream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode },
    audio: true
  });
  localVideo.srcObject = localStream;
  isMicOn = true;
  isCamOn = true;
  updateControlButtons();
  return localStream;
}

function subscribeRoomChat(roomId) {
  if (chatChannel) {
    supabaseClient.removeChannel(chatChannel);
    chatChannel = null;
  }
  chatChannel = supabaseClient
    .channel(`room:${roomId}`)
    .on("broadcast", { event: "msg" }, ({ payload }) => {
      addMessage(`${payload.sender}: ${payload.text}`);
    })
    .on("broadcast", { event: "reaction" }, ({ payload }) => {
      addReactionMessage(payload.sender, payload.emoji);
    })
    .on("broadcast", { event: "profile" }, ({ payload }) => {
      if (payload?.userId !== currentUser?.id && payload?.profile) {
        remoteTag.textContent = formatProfileLabel(payload.profile);
      }
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED" && userProfile) {
        chatChannel.send({
          type: "broadcast",
          event: "profile",
          payload: { userId: currentUser.id, profile: userProfile }
        });
      }
    });
}

async function findOrCreateRoom() {
  const userId = currentUser.id;
  try {
    await supabaseClient.from("queue").delete().eq("user_id", userId);
    const { data: waiting } = await supabaseClient
      .from("queue")
      .select("*")
      .neq("user_id", userId)
      .limit(1);

    if (waiting && waiting.length > 0) {
      const peer = waiting[0];
      const roomId = `room_${[userId, peer.user_id].sort().join("_").slice(0, 32)}`;
      await supabaseClient.from("queue").delete().eq("user_id", peer.user_id);
      return roomId;
    }

    await supabaseClient.from("queue").insert({ user_id: userId });
  } catch (_) {}

  return "callbuddy_lobby_room";
}

async function tryLoadZegoEngine() {
  if (typeof ZegoExpressEngineRef === "function") return ZegoExpressEngineRef;

  const sources = [
    "https://esm.sh/zego-express-engine-webrtc@3",
    "https://cdn.jsdelivr.net/npm/zego-express-engine-webrtc@3/+esm"
  ];

  for (const url of sources) {
    try {
      const mod = await import(url);
      const Ctor = mod?.ZegoExpressEngine || mod?.default?.ZegoExpressEngine || mod?.default;
      if (typeof Ctor === "function") {
        ZegoExpressEngineRef = Ctor;
        return Ctor;
      }
    } catch (e) {
      console.warn("Zego CDN failed:", url, e);
    }
  }
  return null;
}

async function joinZegoRoom(roomId, stream) {
  const ZegoCtor = await tryLoadZegoEngine();
  if (!ZegoCtor) {
    addMessage("Zego SDK load nahi hua — Chat & Camera active hain.");
    return;
  }

  const userId = currentUser.id.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20) || `u_${Date.now()}`;
  const userName = userProfile?.name || (currentUser.email || "User").split("@")[0];

  zg = new ZegoCtor(ZEGO_APP_ID, "");

  zg.on("roomStreamUpdate", async (_rID, updateType, streamList) => {
    if (updateType === "ADD" && streamList.length > 0) {
      const rStream = streamList[0];
      remoteStreamId = rStream.streamID;
      const remoteMedia = await zg.startPlayingStream(remoteStreamId);
      remoteVideo.srcObject = remoteMedia;
      addMessage("Partner connect ho gaya.");
    } else if (updateType === "DELETE" && streamList.length > 0) {
      if (remoteStreamId) {
        zg.stopPlayingStream(remoteStreamId);
        remoteStreamId = null;
      }
      remoteVideo.srcObject = null;
      remoteTag.textContent = "Partner";
      addMessage("Partner disconnect ho gaya.");
    }
  });

  const token = typeof ZegoCtor.generateTestToken === "function"
    ? ZegoCtor.generateTestToken(ZEGO_APP_ID, userId, ZEGO_SERVER_SECRET, roomId, 3600)
    : "";

  await zg.loginRoom(roomId, token, { userID: userId, userName }, { userUpdate: true });
  const publishStreamId = `stream_${userId}_${Date.now().toString().slice(-4)}`;
  await zg.startPublishingStream(publishStreamId, stream);
}

async function startCall() {
  if (!currentUser) return;
  try {
    setCallControlsActive(true);
    remoteTag.textContent = "Searching...";
    addMessage("Partner dhoondh rahe hain...");

    const stream = await initCamera();
    const roomId = await findOrCreateRoom();
    currentRoomId = roomId;
    subscribeRoomChat(roomId);

    try {
      await joinZegoRoom(roomId, stream);
    } catch (zegoErr) {
      console.error("Zego login error:", zegoErr);
      addMessage(`Video room note: ${formatErr(zegoErr)}`);
    }

    addMessage(`Room ready: ${roomId}`);
  } catch (err) {
    console.error("Start call error:", err);
    addMessage(`Start error: ${formatErr(err)}`);
    await stopCall();
  }
}

async function stopCall() {
  if (currentUser) {
    try {
      await supabaseClient.from("queue").delete().eq("user_id", currentUser.id);
    } catch (_) {}
  }
  if (chatChannel) {
    supabaseClient.removeChannel(chatChannel);
    chatChannel = null;
  }
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop());
    localStream = null;
  }
  localVideo.srcObject = null;
  remoteVideo.srcObject = null;
  remoteTag.textContent = "Partner";

  if (zg && currentRoomId) {
    try {
      await zg.logoutRoom(currentRoomId);
      zg.destroyEngine();
    } catch (_) {}
  }
  zg = null;
  currentRoomId = null;
  remoteStreamId = null;

  isMicOn = true;
  isCamOn = true;
  updateControlButtons();
  setCallControlsActive(false);
  addMessage("Call stop ho gayi.");
}

startBtn.addEventListener("click", startCall);

nextBtn.addEventListener("click", async () => {
  await stopCall();
  await startCall();
});

stopBtn.addEventListener("click", stopCall);

muteBtn.addEventListener("click", () => {
  if (!localStream) return;
  isMicOn = !isMicOn;
  localStream.getAudioTracks().forEach((track) => {
    track.enabled = isMicOn;
  });
  updateControlButtons();
});

camBtn.addEventListener("click", () => {
  if (!localStream) return;
  isCamOn = !isCamOn;
  localStream.getVideoTracks().forEach((track) => {
    track.enabled = isCamOn;
  });
  updateControlButtons();
});

flipCamBtn.addEventListener("click", async () => {
  if (!localStream) return;
  facingMode = facingMode === "user" ? "environment" : "user";
  try {
    const newStream = await initCamera();
    if (zg && currentRoomId) {
      const publishStreamId = `stream_${currentUser.id.slice(0, 12)}_${Date.now().toString().slice(-4)}`;
      await zg.startPublishingStream(publishStreamId, newStream);
    }
  } catch (err) {
    addMessage(`Camera switch error: ${formatErr(err)}`);
  }
});

document.querySelectorAll(".react-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const emoji = btn.dataset.emoji;
    if (!emoji || !chatChannel) return;

    const sender = userProfile?.name || (currentUser?.email || "You").split("@")[0];
    await chatChannel.send({
      type: "broadcast",
      event: "reaction",
      payload: { sender, emoji }
    });
    addReactionMessage("You", emoji);
  });
});

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text || !chatChannel) return;

  const sender = userProfile?.name || (currentUser?.email || "You").split("@")[0];
  await chatChannel.send({
    type: "broadcast",
    event: "msg",
    payload: { sender, text }
  });
  addMessage(`You: ${text}`);
  chatInput.value = "";
});

window.addEventListener("beforeunload", () => {
  if (localStream) localStream.getTracks().forEach((t) => t.stop());
});

(async () => {
  const { data } = await supabaseClient.auth.getSession();
  setAuthUI(data.session);
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    setAuthUI(session);
  });
})();