import nodemailer from "nodemailer";
import env from "../../config/env.js";

// Emails sent while running the tests, instead of really sending them
export const outbox = [];

let transport;

const deliver = async (message) => {
  if (env.nodeEnv === "test") {
    outbox.push(message);
    return;
  }
  if (!env.smtpUrl) {
    // Only possible outside production: config/env.js refuses to start there without SMTP_URL
    console.log(`\n--- Email to ${message.to} (SMTP_URL is not set, so it is only shown here) ---\n${message.text}\n---\n`);
    return;
  }
  transport ??= nodemailer.createTransport(env.smtpUrl);
  await transport.sendMail({ from: env.mailFrom, ...message });
};

// Not awaited by the caller: the answer must take equally long whether or not the address has an account
const send = (message) => {
  deliver(message).catch((err) => console.error("Could not send email:", err.message));
};

// The token is behind a #, so it never reaches server logs or the Referer header
export const sendVerification = (email, token) =>
  send({
    to: email,
    subject: "Confirm your email for MicroBlog",
    text: `Welcome to MicroBlog!\n\nOpen this link within 24 hours to finish creating your account:\n${env.appUrl}/verify-email#${token}\n\nIf you didn't sign up, ignore this email and no account will be created.`,
  });

export const sendAlreadyRegistered = (email) =>
  send({
    to: email,
    subject: "You already have a MicroBlog account",
    text: `Someone tried to sign up for MicroBlog with this address, but it already has an account.\n\nIf it was you, log in here:\n${env.appUrl}/login\n\nIf it wasn't, you can ignore this email.`,
  });
