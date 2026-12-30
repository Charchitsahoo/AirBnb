const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { isPhoneNumber, isWebUrl } = require("../utils/profileRules");
const Schema = mongoose.Schema;

const DEFAULT_PROFILE_IMAGE = "/images/default-profile.svg";

const HASH_ROUNDS = 10;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores anything after this

// Compared against when an email is unknown, so that both cases take the same time
const DUMMY_HASH = bcrypt.hashSync("no user has this password", HASH_ROUNDS);

const userSchema = new Schema({
    username: {
        type: String,
        required: [true, "Username is required"],
        trim: true,
        lowercase: true,
        minlength: [3, "Username must be at least 3 characters"],
        maxlength: [30, "Username must be 30 characters or fewer"],
        match: [/^[a-z0-9_-]+$/, "Username can only contain letters, numbers, - and _"],
        unique: true,
    },
    email: {
        type: String,
        required: [true, "Email is required"],
        trim: true,
        lowercase: true,
        maxlength: [254, "Email is too long"],
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address"],
        unique: true,
    },
    // Google's number for this person, if they continue with Google. It never changes, unlike
    // an email address. "sparse" lets any number of accounts have none.
    googleId: { type: String, unique: true, sparse: true, select: false },

    // Set this to the plain password: it is replaced with a hash before saving.
    // Accounts made with Google have none.
    password: {
        type: String,
        required: [function () { return !this.googleId; }, "Password is required"],
        minlength: [8, "Password must be at least 8 characters"],
        validate: {
            validator: (password) => Buffer.byteLength(password) <= MAX_PASSWORD_BYTES,
            message: "Password is too long (72 characters at most)",
        },
        select: false, // left out of query results unless asked for
    },

    // Profile details. All optional, so accounts from before they existed still work.
    fullName: {
        type: String,
        trim: true,
        default: "",
        maxlength: [100, "Full name must be 100 characters or fewer"],
    },
    phoneNumber: {
        type: String,
        trim: true,
        default: "",
        validate: [isPhoneNumber, "Enter a valid phone number, such as +91 98765 43210"],
    },
    bio: {
        type: String,
        trim: true,
        default: "",
        maxlength: [500, "Bio must be 500 characters or fewer"],
    },
    profileImage: {
        type: String,
        trim: true,
        default: "",
        validate: [isWebUrl, "Profile image must be a web address starting with http:// or https://"],
    },

    // Only changed by POST /host/register, never by a form field
    accountType: {
        type: String,
        enum: ["guest", "host"],
        default: "guest",
    },
}, { timestamps: true });

// Worked out from the fields above, not stored, so they can never disagree with them
userSchema.virtual("isHost").get(function () {
    return this.accountType === "host";
});
userSchema.virtual("displayName").get(function () {
    return this.fullName || this.username;
});
userSchema.virtual("profileImageUrl").get(function () {
    return this.profileImage || DEFAULT_PROFILE_IMAGE;
});

userSchema.pre("save", async function () {
    if (this.isModified("password")) {
        this.password = await bcrypt.hash(this.password, HASH_ROUNDS);
    }
});

// Returns the user if the email and password are right, otherwise null
userSchema.statics.findByCredentials = async function (email, password) {
    const user = await this.findOne({ email: email.toLowerCase() }).select("+password");
    const matches = await bcrypt.compare(password, user?.password || DUMMY_HASH);
    return user?.password && matches ? user : null;
};

// How this person can log in, such as ["Email and password", "Google"]
userSchema.statics.getLoginMethods = async function (id) {
    const user = await this.findById(id).select("+password +googleId").lean();
    return [user?.password && "Email and password", user?.googleId && "Google"].filter(Boolean);
};

module.exports = mongoose.model("User", userSchema);
