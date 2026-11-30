import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { assertAtlasMigrationEnvironment } from './demo-safety.js';
import { env } from '../Config/Env.js';
import { mongoose } from '../Config/Database.js';
import { Translation } from '../Models/TranslationModel.js';
import { validateTranslationUpdate } from '../Validation/TranslationValidation.js';

const apply = process.argv.includes('--apply');
const backupArg = process.argv.find((arg) => arg.startsWith('--backup-manifest='));
const backupManifestPath = backupArg
  ? resolve(backupArg.slice('--backup-manifest='.length))
  : '';

const additions = {
  en: {
    home: {
      testimonialsLede:
        'Real experiences from patients who trusted PrimeCare with their care.',
      testimonialsEmptyTitle: 'No published testimonials yet',
      testimonialsEmptyDescription:
        'Be the first to share your experience with PrimeCare.',
      testimonialDisclaimer:
        'Testimonials reflect individual experiences and opinions. They do not guarantee medical outcomes or replace professional medical advice.',
      shareExperience: 'Share your experience',
      shareExperienceDescription:
        'Tell other patients about your visit. Reviews are moderated before they appear on the website.',
      writeReview: 'Write a review',
      reviewFormTitle: 'Share your experience',
      reviewFormDescription:
        'Your review will be submitted for moderation. It will not appear publicly until an administrator approves and publishes it.',
      reviewName: 'Patient name',
      reviewNamePlaceholder: 'Your full name',
      reviewRating: 'Rating',
      reviewRatingHint: 'Select a rating from 1 to 5 stars.',
      reviewStars: 'stars',
      reviewMessage: 'Review message',
      reviewMessagePlaceholder: 'Describe your experience at PrimeCare…',
      reviewMessageHint: 'Write between {min} and {max} characters.',
      reviewEmail: 'Email address',
      reviewEmailHint:
        'Optional. Used only for moderation follow-up and never shown publicly.',
      reviewConsent:
        'I consent to PrimeCare publishing this review on its website after moderation.',
      reviewSubmit: 'Submit review',
      reviewSubmitting: 'Submitting…',
      reviewSuccessTitle: 'Thank you for sharing your experience',
      reviewSuccess:
        'Your review has been submitted and is awaiting moderation. It will appear on the website only after an administrator approves and publishes it.',
      reviewAnother: 'Submit another review',
      reviewNameError: 'Enter a patient name between 2 and 120 characters.',
      reviewRatingError: 'Select a rating from 1 to 5 stars.',
      reviewMessageError: 'Enter a review between 10 and 3,000 characters.',
      reviewEmailError: 'Enter a valid email address or leave this field blank.',
      reviewConsentError: 'Publication consent is required before submitting a review.',
      reviewRateLimit:
        'Too many reviews were submitted recently. Please try again later.',
      reviewDuplicate:
        'A similar review was submitted recently. Please wait before submitting again.',
      reviewValidationError: 'Please check the highlighted fields and try again.',
      reviewSubmitError: 'Your review could not be submitted. Please try again.',
    },
    admin: {
      testimonialManager: {
        eyebrow: 'Review management',
        title: 'Patient testimonials',
        description:
          'Moderate patient feedback and control which reviews appear on the public website.',
        stats: {
          label: 'Review statistics',
          total: 'Total reviews',
          pending: 'Pending review',
          approved: 'Approved',
          published: 'Published',
          rejected: 'Rejected',
          error: 'Review statistics could not be loaded.',
        },
        filters: {
          search: 'Search reviews',
          searchPlaceholder: 'Patient name or review text',
          status: 'Review status',
          allStatuses: 'All review statuses',
          publication: 'Publication',
          allPublications: 'All publication statuses',
          rating: 'Rating',
          allRatings: 'All ratings',
          ratingOption: '{rating} stars',
          from: 'From',
          to: 'To',
          reset: 'Reset filters',
        },
        status: {
          pending: 'Pending review',
          approved: 'Approved',
          rejected: 'Rejected',
        },
        publication: {
          published: 'Published',
          unpublished: 'Not published',
        },
        table: {
          caption: 'All reviews',
          patient: 'Patient',
          rating: 'Rating',
          review: 'Review',
          submitted: 'Submitted',
          status: 'Review status',
          publication: 'Publication',
          actions: 'Actions',
          noReviewText: 'No review text',
          sourcePatient: 'Patient submission',
          sourceAdmin: 'Added by admin',
        },
        actions: {
          view: 'Review details',
          approve: 'Approve review',
          reject: 'Reject review',
          publish: 'Publish to website',
          unpublish: 'Remove from website',
          returnToPending: 'Return to pending review',
          edit: 'Edit review',
          delete: 'Delete review',
          save: 'Save changes',
          cancel: 'Cancel',
          saveNotes: 'Save moderation notes',
        },
        details: {
          title: 'Review details',
          reviewContent: 'Review content',
          submissionDetails: 'Submission details',
          submittedAt: 'Submitted',
          email: 'Patient email',
          emailPrivate: 'Only visible to authorized administrators.',
          source: 'Source',
          consent: 'Publication consent',
          consentGiven: 'Consent provided',
          consentMissing: 'Consent not provided',
          moderation: 'Moderation',
          approvalStatus: 'Approval status',
          publicationStatus: 'Publication status',
          rejectionReason: 'Rejection reason',
          moderationNotes: 'Internal moderation notes',
          moderationNotesHint:
            'These notes are internal and never appear on the public website.',
          moderationNotesPlaceholder: 'Add context for other administrators…',
          noNotes: 'No moderation notes yet.',
          reviewedAt: 'Reviewed',
          publishedAt: 'Published',
          editTitle: 'Edit review',
          patientName: 'Patient name',
          rating: 'Rating',
          englishMessage: 'English review',
          banglaMessage: 'Bangla review',
        },
        empty: {
          filteredTitle: 'No reviews match these filters',
          filteredDescription: 'Try a different search, status, rating or date range.',
          allTitle: 'No reviews yet',
          allDescription: 'New patient submissions will appear here for moderation.',
        },
        loadError: 'Reviews could not be loaded.',
        retry: 'Try again',
        createNote:
          'New reviews are saved as pending and stay hidden until you approve and publish them.',
        toasts: {
          approved: 'Review approved. It is not published yet.',
          rejected: 'Review rejected.',
          published: 'Review published to the website.',
          unpublished: 'Review removed from the website.',
          pending: 'Review returned to pending.',
          saved: 'Review updated.',
          notesSaved: 'Moderation notes saved.',
          deleted: 'Review deleted.',
        },
        dialogs: {
          rejectTitle: 'Reject this review?',
          rejectDescription:
            'The review will remain hidden from the public website. Add a reason for the moderation record.',
          rejectReasonLabel: 'Rejection reason',
          rejectReasonPlaceholder: 'Explain why this review is being rejected…',
          rejectConfirm: 'Reject review',
          publishTitle: 'Publish this review?',
          publishDescription:
            'The review will be visible on the public website immediately.',
          publishConfirm: 'Publish to website',
          unpublishTitle: 'Remove this review from the website?',
          unpublishDescription:
            'The review will be hidden from the public website. Its approval status will not change.',
          unpublishConfirm: 'Remove from website',
          pendingTitle: 'Return this review to pending?',
          pendingDescription:
            'The review will be hidden from the public website and will require approval again.',
          pendingConfirm: 'Return to pending',
          deleteTitle: 'Delete this review?',
          deleteDescription: 'This permanently deletes the review and cannot be undone.',
          deleteConfirm: 'Delete review',
          cancel: 'Cancel',
        },
        errors: {
          reasonRequired: 'Enter a rejection reason of at least 2 characters.',
          nameInvalid: 'Enter a patient name between 2 and 120 characters.',
          ratingInvalid: 'Choose a rating from 1 to 5 stars.',
          messageRequired: 'Enter the review text in English or Bangla.',
          englishMessageRequired: 'Enter the review text in English.',
          actionFailed: 'The action could not be completed. Please try again.',
          conflict: "This action is not allowed for the review's current status.",
          invalidAction: 'The review could not be updated with those values.',
        },
      },
    },
  },
  bn: {
    home: {
      testimonialsLede: 'প্রাইমকেয়ারে চিকিৎসা নেওয়া রোগীদের বাস্তব অভিজ্ঞতা।',
      testimonialsEmptyTitle: 'এখনো কোনো প্রকাশিত মতামত নেই',
      testimonialsEmptyDescription:
        'প্রাইমকেয়ারের সাথে আপনার অভিজ্ঞতা শেয়ার করা প্রথম ব্যক্তি হোন।',
      testimonialDisclaimer:
        'এই মতামতগুলো ব্যক্তিগত অভিজ্ঞতা ও দৃষ্টিভঙ্গি তুলে ধরে। এগুলো চিকিৎসার ফলাফল নিশ্চিত করে না বা পেশাদার চিকিৎসা পরামর্শের বিকল্প নয়।',
      shareExperience: 'আপনার অভিজ্ঞতা শেয়ার করুন',
      shareExperienceDescription:
        'আপনার সফর সম্পর্কে অন্য রোগীদের জানান। ওয়েবসাইটে প্রকাশের আগে মতামতগুলো পর্যালোচনা করা হয়।',
      writeReview: 'একটি মতামত লিখুন',
      reviewFormTitle: 'আপনার অভিজ্ঞতা শেয়ার করুন',
      reviewFormDescription:
        'আপনার মতামত পর্যালোচনার জন্য জমা দেওয়া হবে। কোনো অ্যাডমিন অনুমোদন ও প্রকাশ করার আগে এটি প্রকাশ্যে দেখা যাবে না।',
      reviewName: 'রোগীর নাম',
      reviewNamePlaceholder: 'আপনার পূর্ণ নাম',
      reviewRating: 'রেটিং',
      reviewRatingHint: '১ থেকে ৫ তারার মধ্যে একটি রেটিং নির্বাচন করুন।',
      reviewStars: 'তারা',
      reviewMessage: 'মতামতের লেখা',
      reviewMessagePlaceholder: 'প্রাইমকেয়ারে আপনার অভিজ্ঞতা বর্ণনা করুন…',
      reviewMessageHint: '{min} থেকে {max} অক্ষরের মধ্যে লিখুন।',
      reviewEmail: 'ইমেইল ঠিকানা',
      reviewEmailHint:
        'ঐচ্ছিক। শুধুমাত্র পর্যালোচনার প্রয়োজনে ব্যবহৃত হয় এবং কখনো প্রকাশ্যে দেখানো হয় না।',
      reviewConsent:
        'পর্যালোচনার পর প্রাইমকেয়ার তার ওয়েবসাইটে এই মতামত প্রকাশ করতে আমি সম্মতি দিচ্ছি।',
      reviewSubmit: 'মতামত জমা দিন',
      reviewSubmitting: 'জমা দেওয়া হচ্ছে…',
      reviewSuccessTitle: 'আপনার অভিজ্ঞতা শেয়ার করার জন্য ধন্যবাদ',
      reviewSuccess:
        'আপনার মতামত জমা হয়েছে এবং পর্যালোচনার অপেক্ষায় আছে। কোনো অ্যাডমিন অনুমোদন ও প্রকাশ করার পরেই এটি ওয়েবসাইটে দেখা যাবে।',
      reviewAnother: 'আরেকটি মতামত জমা দিন',
      reviewNameError: '২ থেকে ১২০ অক্ষরের মধ্যে রোগীর নাম লিখুন।',
      reviewRatingError: '১ থেকে ৫ তারার মধ্যে একটি রেটিং নির্বাচন করুন।',
      reviewMessageError: '১০ থেকে ৩,০০০ অক্ষরের মধ্যে মতামত লিখুন।',
      reviewEmailError: 'সঠিক ইমেইল ঠিকানা লিখুন অথবা এই ঘরটি খালি রাখুন।',
      reviewConsentError: 'মতামত জমা দেওয়ার আগে প্রকাশের সম্মতি প্রয়োজন।',
      reviewRateLimit:
        'সম্প্রতি অনেক বেশি মতামত জমা দেওয়া হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।',
      reviewDuplicate:
        'সম্প্রতি একটি অনুরূপ মতামত জমা দেওয়া হয়েছে। আবার জমা দেওয়ার আগে অপেক্ষা করুন।',
      reviewValidationError: 'চিহ্নিত ঘরগুলো পরীক্ষা করে আবার চেষ্টা করুন।',
      reviewSubmitError: 'আপনার মতামত জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    },
    admin: {
      testimonialManager: {
        eyebrow: 'পর্যালোচনা ব্যবস্থাপনা',
        title: 'রোগীর মতামত',
        description:
          'রোগীদের মতামত পর্যালোচনা করুন এবং ওয়েবসাইটে কোন মতামত প্রকাশিত হবে তা নিয়ন্ত্রণ করুন।',
        stats: {
          label: 'পর্যালোচনার পরিসংখ্যান',
          total: 'মোট মতামত',
          pending: 'পর্যালোচনার অপেক্ষায়',
          approved: 'অনুমোদিত',
          published: 'প্রকাশিত',
          rejected: 'প্রত্যাখ্যাত',
          error: 'পর্যালোচনার পরিসংখ্যান লোড করা যায়নি।',
        },
        filters: {
          search: 'মতামত খুঁজুন',
          searchPlaceholder: 'রোগীর নাম বা মতামতের লেখা',
          status: 'পর্যালোচনার অবস্থা',
          allStatuses: 'সব পর্যালোচনার অবস্থা',
          publication: 'প্রকাশের অবস্থা',
          allPublications: 'সব প্রকাশের অবস্থা',
          rating: 'রেটিং',
          allRatings: 'সব রেটিং',
          ratingOption: '{rating} তারা',
          from: 'থেকে',
          to: 'পর্যন্ত',
          reset: 'ফিল্টার রিসেট করুন',
        },
        status: {
          pending: 'পর্যালোচনার অপেক্ষায়',
          approved: 'অনুমোদিত',
          rejected: 'প্রত্যাখ্যাত',
        },
        publication: {
          published: 'প্রকাশিত',
          unpublished: 'প্রকাশিত নয়',
        },
        table: {
          caption: 'সব মতামত',
          patient: 'রোগী',
          rating: 'রেটিং',
          review: 'মতামত',
          submitted: 'জমা দেওয়া হয়েছে',
          status: 'পর্যালোচনার অবস্থা',
          publication: 'প্রকাশের অবস্থা',
          actions: 'কার্যক্রম',
          noReviewText: 'কোনো মতামতের লেখা নেই',
          sourcePatient: 'রোগীর জমা দেওয়া',
          sourceAdmin: 'অ্যাডমিনের যোগ করা',
        },
        actions: {
          view: 'মতামতের বিস্তারিত',
          approve: 'মতামত অনুমোদন করুন',
          reject: 'মতামত প্রত্যাখ্যান করুন',
          publish: 'ওয়েবসাইটে প্রকাশ করুন',
          unpublish: 'ওয়েবসাইট থেকে সরান',
          returnToPending: 'আবার পর্যালোচনার অপেক্ষায় রাখুন',
          edit: 'মতামত সম্পাদনা করুন',
          delete: 'মতামত মুছুন',
          save: 'পরিবর্তন সংরক্ষণ করুন',
          cancel: 'বাতিল',
          saveNotes: 'মডারেশন নোট সংরক্ষণ করুন',
        },
        details: {
          title: 'মতামতের বিস্তারিত',
          reviewContent: 'মতামতের বিষয়বস্তু',
          submissionDetails: 'জমা দেওয়ার তথ্য',
          submittedAt: 'জমা দেওয়া হয়েছে',
          email: 'রোগীর ইমেইল',
          emailPrivate: 'শুধুমাত্র অনুমোদিত অ্যাডমিনরা দেখতে পারেন।',
          source: 'উৎস',
          consent: 'প্রকাশের সম্মতি',
          consentGiven: 'সম্মতি দেওয়া হয়েছে',
          consentMissing: 'সম্মতি দেওয়া হয়নি',
          moderation: 'মডারেশন',
          approvalStatus: 'অনুমোদনের অবস্থা',
          publicationStatus: 'প্রকাশের অবস্থা',
          rejectionReason: 'প্রত্যাখ্যানের কারণ',
          moderationNotes: 'অভ্যন্তরীণ মডারেশন নোট',
          moderationNotesHint:
            'এই নোটগুলো অভ্যন্তরীণ এবং কখনোই পাবলিক ওয়েবসাইটে দেখা যায় না।',
          moderationNotesPlaceholder: 'অন্য অ্যাডমিনদের জন্য প্রসঙ্গ যোগ করুন…',
          noNotes: 'এখনো কোনো মডারেশন নোট নেই।',
          reviewedAt: 'পর্যালোচিত',
          publishedAt: 'প্রকাশিত',
          editTitle: 'মতামত সম্পাদনা',
          patientName: 'রোগীর নাম',
          rating: 'রেটিং',
          englishMessage: 'ইংরেজি মতামত',
          banglaMessage: 'বাংলা মতামত',
        },
        empty: {
          filteredTitle: 'এই ফিল্টারগুলোর সাথে কোনো মতামত মেলেনি',
          filteredDescription: 'অন্য অনুসন্ধান, অবস্থা, রেটিং বা তারিখ পরিসীমা চেষ্টা করুন।',
          allTitle: 'এখনো কোনো মতামত নেই',
          allDescription: 'নতুন রোগীর জমা দেওয়া মতামত এখানে পর্যালোচনার জন্য দেখা যাবে।',
        },
        loadError: 'মতামতগুলো লোড করা যায়নি।',
        retry: 'আবার চেষ্টা করুন',
        createNote:
          'নতুন মতামত পর্যালোচনার অপেক্ষায় সংরক্ষিত হয় এবং আপনি অনুমোদন ও প্রকাশ না করা পর্যন্ত লুকানো থাকে।',
        toasts: {
          approved: 'মতামত অনুমোদিত হয়েছে। এটি এখনো প্রকাশিত হয়নি।',
          rejected: 'মতামত প্রত্যাখ্যাত হয়েছে।',
          published: 'মতামত ওয়েবসাইটে প্রকাশিত হয়েছে।',
          unpublished: 'মতামত ওয়েবসাইট থেকে সরানো হয়েছে।',
          pending: 'মতামত আবার পর্যালোচনার অপেক্ষায় রাখা হয়েছে।',
          saved: 'মতামত হালনাগাদ হয়েছে।',
          notesSaved: 'মডারেশন নোট সংরক্ষণ হয়েছে।',
          deleted: 'মতামত মুছে ফেলা হয়েছে।',
        },
        dialogs: {
          rejectTitle: 'এই মতামত প্রত্যাখ্যান করবেন?',
          rejectDescription:
            'মতামতটি পাবলিক ওয়েবসাইটে লুকানো থাকবে। মডারেশন রেকর্ডের জন্য একটি কারণ লিখুন।',
          rejectReasonLabel: 'প্রত্যাখ্যানের কারণ',
          rejectReasonPlaceholder: 'এই মতামত কেন প্রত্যাখ্যান করা হচ্ছে তা লিখুন…',
          rejectConfirm: 'মতামত প্রত্যাখ্যান করুন',
          publishTitle: 'এই মতামত প্রকাশ করবেন?',
          publishDescription: 'মতামতটি সাথে সাথে পাবলিক ওয়েবসাইটে দেখা যাবে।',
          publishConfirm: 'ওয়েবসাইটে প্রকাশ করুন',
          unpublishTitle: 'এই মতামত ওয়েবসাইট থেকে সরাবেন?',
          unpublishDescription:
            'মতামতটি পাবলিক ওয়েবসাইট থেকে লুকানো হবে। এর অনুমোদনের অবস্থা পরিবর্তন হবে না।',
          unpublishConfirm: 'ওয়েবসাইট থেকে সরান',
          pendingTitle: 'এই মতামত আবার পর্যালোচনার অপেক্ষায় রাখবেন?',
          pendingDescription:
            'মতামতটি পাবলিক ওয়েবসাইট থেকে লুকানো হবে এবং আবার অনুমোদন প্রয়োজন হবে।',
          pendingConfirm: 'পর্যালোচনার অপেক্ষায় রাখুন',
          deleteTitle: 'এই মতামত মুছবেন?',
          deleteDescription: 'এটি মতামতটি স্থায়ীভাবে মুছে ফেলবে এবং ফিরিয়ে আনা যাবে না।',
          deleteConfirm: 'মতামত মুছুন',
          cancel: 'বাতিল',
        },
        errors: {
          reasonRequired: 'কমপক্ষে ২ অক্ষরের প্রত্যাখ্যানের কারণ লিখুন।',
          nameInvalid: '২ থেকে ১২০ অক্ষরের মধ্যে রোগীর নাম লিখুন।',
          ratingInvalid: '১ থেকে ৫ তারার মধ্যে একটি রেটিং বেছে নিন।',
          messageRequired: 'ইংরেজি বা বাংলায় মতামতের লেখা দিন।',
          englishMessageRequired: 'ইংরেজিতে মতামতের লেখা দিন।',
          actionFailed: 'কাজটি সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
          conflict: 'মতামতের বর্তমান অবস্থায় এই কাজটি অনুমোদিত নয়।',
          invalidAction: 'এই তথ্য দিয়ে মতামতটি হালনাগাদ করা যায়নি।',
        },
      },
    },
  },
};

function getPath(object, path) {
  return path.split('.').reduce((value, key) => value?.[key], object);
}

function setPath(object, path, value) {
  const keys = path.split('.');
  let cursor = object;
  for (const key of keys.slice(0, -1)) {
    if (!cursor[key] || typeof cursor[key] !== 'object' || Array.isArray(cursor[key])) {
      cursor[key] = {};
    }
    cursor = cursor[key];
  }
  cursor[keys.at(-1)] = value;
}

function flatten(value, prefix = '') {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child && typeof child === 'object' && !Array.isArray(child)
      ? flatten(child, path)
      : [[path, child]];
  });
}

function mergeMissingMessages(messages) {
  const merged = structuredClone(messages);
  let missingCount = 0;
  for (const locale of ['en', 'bn']) {
    for (const [path, value] of flatten(additions[locale])) {
      const current = getPath(merged[locale], path);
      if (current === undefined) {
        setPath(merged[locale], path, value);
        missingCount += 1;
      } else if (typeof current !== 'string') {
        throw new Error(`Existing translation key ${locale}.${path} is not text; no changes were made.`);
      }
    }
  }
  return { merged, missingCount };
}

async function hashFile(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

async function validateBackup(target) {
  if (!backupManifestPath) {
    throw new Error('Production writes require --backup-manifest=<private-backup-manifest.json>.');
  }
  const manifest = JSON.parse(await readFile(backupManifestPath, 'utf8'));
  if (
    manifest.database !== 'primecare' ||
    !Array.isArray(manifest.hosts) ||
    !manifest.hosts.some((host) => target.hosts.includes(host))
  ) {
    throw new Error('The backup manifest does not identify the primecare Atlas database.');
  }
  const manifestDirectory = dirname(backupManifestPath);
  const backupPath = isAbsolute(manifest.file)
    ? resolve(manifest.file)
    : resolve(manifestDirectory, manifest.file);
  const pathWithinManifestDirectory = relative(manifestDirectory, backupPath);
  if (
    !manifest.file ||
    pathWithinManifestDirectory.startsWith(`..${sep}`) ||
    pathWithinManifestDirectory === '..' ||
    isAbsolute(pathWithinManifestDirectory)
  ) {
    throw new Error('The backup manifest points outside its private directory.');
  }
  const fileInfo = await stat(backupPath);
  if ((fileInfo.mode & 0o077) !== 0) {
    throw new Error('The Atlas backup must remain private (permissions 0600 or stricter).');
  }
  if ((await hashFile(backupPath)) !== manifest.sha256) {
    throw new Error('The Atlas backup checksum does not match its manifest.');
  }
  const count = Object.values(manifest.collections || {}).reduce((sum, value) => sum + value, 0);
  if (count !== manifest.recordCount) {
    throw new Error('The Atlas backup collection counts do not match its manifest.');
  }
}

let connected = false;
try {
  const target = assertAtlasMigrationEnvironment();
  if (apply) await validateBackup(target);

  await mongoose.connect(env.mongodbUrl, {
    dbName: target.databaseName,
    autoCreate: false,
    autoIndex: false,
    maxPoolSize: 1,
    connectTimeoutMS: 10000,
    serverSelectionTimeoutMS: 10000,
  });
  connected = true;
  if (mongoose.connection.name !== 'primecare') {
    throw new Error('Connected database name does not match the explicitly requested primecare target.');
  }

  const existing = await Translation.findOne({ key: 'messages' })
    .select('messages updatedAt')
    .lean();
  if (!existing || !existing.messages || !existing.updatedAt) {
    throw new Error('The existing Atlas translation catalog is missing required data; no changes were made.');
  }
  const currentValidation = validateTranslationUpdate({ messages: existing.messages });
  if (currentValidation.error) {
    throw new Error('The existing translation catalog is invalid; it was preserved for manual review.');
  }

  const { merged, missingCount } = mergeMissingMessages(existing.messages);
  const nextValidation = validateTranslationUpdate({ messages: merged });
  if (nextValidation.error) {
    throw new Error(`The additive translation update failed bilingual catalog validation: ${nextValidation.error}`);
  }

  if (!apply) {
    console.log(JSON.stringify({
      database: mongoose.connection.name,
      mode: 'dry-run',
      missingLocaleEntries: missingCount,
      messageCount: nextValidation.messageCount,
      existingCatalogPreserved: true,
    }, null, 2));
  } else if (missingCount === 0) {
    console.log(JSON.stringify({
      database: mongoose.connection.name,
      mode: 'already-current',
      messageCount: nextValidation.messageCount,
      existingCatalogPreserved: true,
    }, null, 2));
  } else {
    const result = await Translation.updateOne(
      { _id: existing._id, updatedAt: existing.updatedAt },
      { $set: { messages: merged, updatedBy: 'testimonial-translations' } },
      { runValidators: true },
    );
    if (result.modifiedCount !== 1) {
      throw new Error('The translation catalog changed during this update; no overwrite was attempted.');
    }

    const verified = await Translation.findOne({ key: 'messages' })
      .select('messages updatedAt')
      .lean();
    const verification = validateTranslationUpdate({ messages: verified?.messages });
    const remainingMissing = verified
      ? mergeMissingMessages(verified.messages).missingCount
      : Number.POSITIVE_INFINITY;
    if (
      !verified ||
      verification.error ||
      verification.messageCount !== nextValidation.messageCount ||
      remainingMissing > 0
    ) {
      throw new Error('The additive translation update failed post-write verification.');
    }
    console.log(JSON.stringify({
      database: mongoose.connection.name,
      mode: 'applied',
      addedLocaleEntries: missingCount,
      messageCount: verification.messageCount,
      bilingualCatalogVerified: true,
    }, null, 2));
  }
} catch (error) {
  console.error(`Testimonial translation migration refused safely: ${error?.message || 'validation failed.'}`);
  process.exitCode = 1;
} finally {
  if (connected) await mongoose.disconnect();
}
