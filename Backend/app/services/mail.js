import nodemailer from "nodemailer";
import env from "../../config/env.js";

// Emails sent while running the tests, instead of really sending them
export const outbox = [];

let transport;

// In production there has to be a mail server: links in emails must never end up in the logs
export const canSendMail = () => env.nodeEnv !== "production" || Boolean(env.smtpUrl && env.mailFrom);

const deliver = async (message) => {
  if (env.nodeEnv === "test") {
    outbox.push(message);
    return;
  }
  if (!canSendMail()) throw new Error("SMTP_URL and MAIL_FROM are not set");
  if (!env.smtpUrl) {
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
    text: `Someone tried to sign up for MicroBlog with this address, but it already has an account.\n\nIf it was you, log in here:\n${env.appUrl}/login\n\nForgot your password? Choose a new one here:\n${env.appUrl}/forgot-password\n\nIf it wasn't, you can ignore this email.`,
  });

export const sendPasswordReset = (email, token) =>
  send({
    to: email,
    subject: "Choose a new MicroBlog password",
    text: `Someone asked to reset the password of your MicroBlog account.\n\nOpen this link within 1 hour to choose a new one:\n${env.appUrl}/new-password#${token}\n\nIf it wasn't you, ignore this email. Your password stays the same.`,
  });

export const sendPasswordChanged = (email) =>
  send({
    to: email,
    subject: "Your MicroBlog password was changed",
    text: `The password of your MicroBlog account was just changed using a link we emailed to you.\n\nIf it wasn't you, somebody else may be able to read your email. Secure your email account first, then choose a new password here:\n${env.appUrl}/forgot-password`,
  });
