import { hashPassword } from "./passwords.js";

export function makeId(prefix = "id") {
  return (
    prefix +
    "-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 8)
  );
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function deepMerge(base, incoming) {
  if (Array.isArray(incoming)) return incoming;
  if (!isPlainObject(incoming)) {
    return incoming === undefined ? base : incoming;
  }
  const result = isPlainObject(base) ? { ...base } : {};
  Object.keys(incoming).forEach((key) => {
    result[key] = deepMerge(result[key], incoming[key]);
  });
  return result;
}

export function defaultInvitation() {
  return {
    couple: {
      groom: {
        nickname: "Bagas",
        fullName: "Raden Bagas Adiputra, S.T.",
        fatherName: "Bapak R. Suryo Hadiwijoyo",
        motherName: "Ibu Rr. Wulandari",
        origin: "Yogyakarta",
        photo: "assets/images/photos/groom.jpg"
      },
      bride: {
        nickname: "Ayu",
        fullName: "Ayu Sekar Arum, S.Pd.",
        fatherName: "Bapak H. Joko Pramono",
        motherName: "Ibu Hj. Sri Lestari",
        origin: "Surakarta",
        photo: "assets/images/photos/bride.jpg"
      }
    },
    events: {
      akad: {
        title: "Akad Nikah",
        label: "Prosesi Sakral",
        dateText: "Sabtu, 12 Juni 2027",
        dateISO: "2027-06-12T08:00:00+07:00",
        dateDay: "12",
        dateMonth: "JUN",
        dateYear: "2027",
        time: "08.00 – 10.00 WIB",
        placeName: "Pura Mangkunegaran",
        placeAddress: "Jl. Ronggowarsito No. 3, Keprabon, Surakarta",
        mapsUrl:
          "https://www.google.com/maps/search/?api=1&query=Pura+Mangkunegaran+Surakarta",
        mapsEmbed:
          "https://maps.google.com/maps?q=Pura%20Mangkunegaran%20Surakarta&t=&z=15&ie=UTF8&iwloc=&output=embed"
      },
      reception: {
        title: "Resepsi Pernikahan",
        label: "Temu Kangen",
        dateText: "Sabtu, 12 Juni 2027",
        dateISO: "2027-06-12T11:00:00+07:00",
        dateDay: "12",
        dateMonth: "JUN",
        dateYear: "2027",
        time: "11.00 – 15.00 WIB",
        placeName: "Pendopo Royal Ambarrukmo",
        placeAddress: "Jl. Laksda Adisucipto No. 81, Yogyakarta",
        mapsUrl:
          "https://www.google.com/maps/search/?api=1&query=Pendopo+Royal+Ambarrukmo+Yogyakarta",
        mapsEmbed:
          "https://maps.google.com/maps?q=Pendopo%20Royal%20Ambarrukmo%20Yogyakarta&t=&z=15&ie=UTF8&iwloc=&output=embed"
      }
    },
    music: {
      url: "",
      label: "Musik Latar"
    },
    journey: [
      {
        id: "journey-1",
        year: "2019",
        title: "Sepasang Payung di Malioboro",
        story:
          "Pertemuan sederhana di sore yang rintik hujan menjadi awal cerita yang tak pernah kami rencanakan.",
        photo: "assets/images/photos/journey-1.jpg"
      },
      {
        id: "journey-2",
        year: "2021",
        title: "Tumbuh dalam Doa",
        story:
          "Melewati jarak dan waktu, kami belajar bahwa cinta yang baik selalu disertai kesabaran dan doa.",
        photo: "assets/images/photos/journey-2.jpg"
      },
      {
        id: "journey-3",
        year: "2025",
        title: "Lamaran di Bawah Gunungan",
        story:
          "Dengan restu keluarga dan doa orang-orang terkasih, kami memantapkan hati untuk melangkah bersama.",
        photo: "assets/images/photos/journey-3.jpg"
      },
      {
        id: "journey-4",
        year: "2027",
        title: "Satu Tujuan, Satu Doa",
        story:
          "Hari ini kami mengundang Anda untuk menjadi saksi bahwa dua hati siap menyatu dalam ikatan yang suci.",
        photo: "assets/images/photos/hero-couple.jpg"
      }
    ],
    album: [
      { id: "album-1", photo: "assets/images/photos/gallery-1.jpg", alt: "Bagas dan Ayu berjalan bersama" },
      { id: "album-2", photo: "assets/images/photos/gallery-2.jpg", alt: "Momen hangat Bagas dan Ayu" },
      { id: "album-3", photo: "assets/images/photos/gallery-3.jpg", alt: "Bagas dan Ayu tersenyum bahagia" },
      { id: "album-4", photo: "assets/images/photos/gallery-4.jpg", alt: "Potret romantis Bagas dan Ayu" },
      { id: "album-5", photo: "assets/images/photos/gallery-5.jpg", alt: "Momen kebersamaan Bagas dan Ayu" },
      { id: "album-6", photo: "assets/images/photos/gallery-6.jpg", alt: "Bagas dan Ayu di hari istimewa" }
    ],
    gifts: [
      {
        id: "gift-1",
        bankName: "BCA",
        type: "Bank Transfer",
        accountNumber: "1234567890",
        ownerName: "Ayu Sekar Arum"
      },
      {
        id: "gift-2",
        bankName: "DANA",
        type: "E-Wallet",
        accountNumber: "081234567890",
        ownerName: "Raden Bagas Adiputra"
      }
    ],
    waTemplate:
      "Assalamu'alaikum warahmatullahi wabarakatuh.\n\n" +
      "Dengan penuh rasa syukur, kami mengundang {nama_tamu} untuk hadir pada hari bahagia pernikahan {mempelai_pria} & {mempelai_wanita}.\n\n" +
      "Merupakan suatu kebahagiaan dan kehormatan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.\n\n" +
      "Terima kasih."
  };
}

export function defaultRsvp() {
  const now = Date.now();
  return [
    {
      id: "rsvp-seed-1",
      name: "Raden Mas Damar",
      attendance: "Hadir",
      guests: 2,
      message:
        "Matur nuwun ulemannya. Mugi-mugi dados kulawarga ingkang sakinah, mawaddah, warahmah.",
      createdAt: now - 1000 * 60 * 46
    },
    {
      id: "rsvp-seed-2",
      name: "Sekar Pembayun",
      attendance: "Hadir",
      guests: 1,
      message:
        "Selamat menempuh hidup baru, Bagas dan Ayu. Semoga cinta kalian selalu tumbuh dan menguat setiap hari.",
      createdAt: now - 1000 * 60 * 60 * 5
    },
    {
      id: "rsvp-seed-3",
      name: "Keluarga Wibowo",
      attendance: "Ragu",
      guests: 3,
      message:
        "Barakallahu lakuma wa baraka alaikuma wa jama'a bainakuma fi khair. Semoga hari besarnya berjalan lancar.",
      createdAt: now - 1000 * 60 * 60 * 26
    }
  ];
}

export function defaultGuests() {
  return [
    { id: "guest-seed-1", name: "Raden Mas Damar" },
    { id: "guest-seed-2", name: "Sekar Pembayun" },
    { id: "guest-seed-3", name: "Keluarga Wibowo" }
  ];
}

export function seedDeveloper() {
  const username = process.env.ADMIN_USERNAME || "developer";
  const password = process.env.ADMIN_PASSWORD || "developer123";
  const { salt, passwordHash } = hashPassword(password);
  return {
    id: "dev-owner",
    username,
    name: "Developer",
    role: "developer",
    active: true,
    salt,
    passwordHash,
    createdAt: Date.now()
  };
}

export function seedClients() {
  return [seedDeveloper()];
}

export function sanitizeClient(client) {
  if (!client) return null;
  return {
    id: client.id,
    username: client.username,
    name: client.name || client.username,
    role: client.role,
    active: client.active !== false,
    createdAt: client.createdAt || null
  };
}

export function collectMediaUrls(invitation) {
  const urls = [];
  if (!invitation) return urls;
  const couple = invitation.couple || {};
  [couple.groom, couple.bride].forEach((person) => {
    if (person && person.photo) urls.push(person.photo);
  });
  (invitation.journey || []).forEach((item) => {
    if (item && item.photo) urls.push(item.photo);
  });
  (invitation.album || []).forEach((item) => {
    if (item && item.photo) urls.push(item.photo);
  });
  if (invitation.music && invitation.music.url) urls.push(invitation.music.url);
  return urls;
}

export function normalizeInvitation(incoming) {
  const base = defaultInvitation();
  const merged = deepMerge(base, incoming || {});
  merged.journey = Array.isArray(merged.journey) ? merged.journey : base.journey;
  merged.album = Array.isArray(merged.album) ? merged.album : base.album;
  merged.gifts = Array.isArray(merged.gifts) ? merged.gifts : base.gifts;
  return merged;
}
