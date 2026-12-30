const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Schema = mongoose.Schema;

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
    // Set this to the plain password: it is replaced with a hash before saving
    password: {
        type: String,
        required: [true, "Password is required"],
        minlength: [8, "Password must be at least 8 characters"],
        validate: {
            validator: (password) => Buffer.byteLength(password) <= MAX_PASSWORD_BYTES,
            message: "Password is too long (72 characters at most)",
        },
        select: false, // left out of query results unless asked for
    },
}, { timestamps: true });

userSchema.pre("save", async function () {
    if (this.isModified("password")) {
        this.password = await bcrypt.hash(this.password, HASH_ROUNDS);
    }
});

// Returns the user if the email and password are right, otherwise null
userSchema.statics.findByCredentials = async function (email, password) {
    const user = await this.findOne({ email: email.toLowerCase() }).select("+password");
    const matches = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    return user && matches ? user : null;
};

module.exports = mongoose.model("User", userSchema);
