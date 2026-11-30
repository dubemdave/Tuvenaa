import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, registeredBusinessAddress } from "@/components/policy-page";
import "../policies.css";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <PolicyPage title="Terms of Use">
      <h2>{"About Tuvenaa"}</h2>
      <p>{"Tuvenaa is an online digital activities platform operated by "}<strong>{"TWINKLE DIGITAL SERVICE"}</strong>{", registration number "}<strong>{"9575769"}</strong>{"."}</p>
      <p><strong>{"Website:"}</strong>{" https://tuvenaa.com"}<br /><strong>{"Business address:"}</strong> {registeredBusinessAddress}<br /><strong>{"Customer support:"}</strong>{" "}<a href={"mailto:legitupdate6@gmail.com"}>{"legitupdate6@gmail.com"}</a></p>
      <p>{"These Terms of Use explain how you may access and use Tuvenaa. You must accept these terms to create an account. Read the membership and refund terms before purchasing Premium. Please also read our Privacy Notice before providing personal information."}</p>
      <h2>{"What Tuvenaa provides"}</h2>
      <p>{"Tuvenaa provides online entertainment and learning activities, including music listening challenges, digital skills and remote-work practice exercises, educational puzzles and short fictional animations."}</p>
      <p>{"Activities are intended for recreation and skills practice. They are not offers of paid employment, professional tutoring, investment products or opportunities to earn cash. Tuvenaa does not provide job placement or guarantee employment, income or financial returns."}</p>
      <p>{"Language and international conversation activities remain planned; live chat is not currently available. The website identifies activities that are available, planned or temporarily unavailable. The membership fee does not purchase a service that has not been made available."}</p>
      <h2>{"Eligibility and accounts"}</h2>
      <p>{"You must be at least 18 years old to create and manage an account or make a purchase. Adults may supervise children using suitable educational content, but children may not create their own accounts or submit personal information."}</p>
      <p>{"Provide accurate account information, verify your email address and keep your credentials secure. Do not share your password, let another person impersonate you, or create multiple accounts to claim duplicate rewards."}</p>
      <p>{"A phone number is optional unless we explain a genuine operational, security or legal requirement for it at the point of collection. Notify support if you suspect unauthorized account access."}</p>
      <h2>{"Free and Premium membership"}</h2>
      <p>{"Free accounts may access the account dashboard and other features identified as available to Free users."}</p>
      <p>{"Premium membership costs "}<strong>{"₦6,500 (NGN), payable once"}</strong>{". It is not a recurring subscription, and Tuvenaa will not automatically charge you a renewal fee."}</p>
      <p>{"Premium provides access to the currently available Premium activity library, subject to these terms. Access continues while Tuvenaa operates and your membership remains in good standing; it is not a promise that the platform or any particular activity will exist forever."}</p>
      <p>{"Any separately priced service is not included in the membership fee. No separate service bookings or service payments are currently offered. If additional paid services become available, their price, scope and conditions will be clearly disclosed before purchase."}</p>
      <h2>{"Payment and delivery of digital access"}</h2>
      <p>{"Use only a payment method displayed in your Tuvenaa checkout. When available, you can pay through Paystack or use the manual bank transfer instructions. Checkout shows the amount and what it purchases before you pay. Pay once using one method."}</p>
      <p>{"For a manual transfer, follow the instructions in your account and contact support through the link provided. An administrator verifies the bank credit before activating Premium. Sending a receipt does not confirm a payment."}</p>
      <p>{"Premium access is delivered digitally to your Tuvenaa account after the transaction is successfully verified on our server. Please allow the payment confirmation process to finish before attempting a second payment. If payment succeeds but access is not granted, contact support with your transaction reference and the email address registered to your account."}</p>
      <p>{"We do not ask you to send card numbers, card security codes, banking passwords or one-time passwords by email or through customer support."}</p>
      <h2>{"TunePoints and activity progress"}</h2>
      <p>{"The one-time welcome reward of 20 TunePoints is available after you verify your new account and sign in. Eligible activity completions may earn additional TunePoints in accordance with the rules displayed for each activity."}</p>
      <p><strong>{"TunePoints are virtual, non-monetary reward points. They are not cash, euros, naira, cryptocurrency or a withdrawable balance. They cannot be converted to money, transferred to another person or redeemed for financial returns."}</strong>{" Paying for Premium does not give you any right to cash payouts or investment returns."}</p>
      <p>{"Activity answers may be checked automatically. Rewards and completion records are granted only when the relevant requirements are met, and repeated submissions do not create duplicate completion rewards. Contact support if you believe a score, completion or points record is incorrect."}</p>
      <h2>{"Refunds, cancellations and payment problems"}</h2>
      <p>{"We aim to resolve payment and service problems fairly. If you have been charged twice, charged in error, or paid for Premium access that has not been delivered, contact "}<strong>{"legitupdate6@gmail.com"}</strong>{"."}</p>
      <p>{"Include your registered email address, payment date, amount, transaction reference and a short description of the problem. Do not send full card or sensitive banking details."}</p>
      <p>{"We aim to acknowledge support requests within two business days. We will investigate the transaction and communicate the outcome. If a refund is due, we will arrange it through the appropriate payment channel without unreasonable delay. The time for the funds to appear may depend on the payment provider and your bank."}</p>
      <p>{"You may request cancellation or account closure at any time. We will consider applicable cancellation and refund rights, the circumstances of your purchase and the access already delivered. Closing an account is not in itself an automatic refund decision. Nothing in these terms limits any cancellation, refund, redress or other consumer rights that cannot lawfully be excluded."}</p>
      <h2>{"Acceptable use"}</h2>
      <p>{"Do not use Tuvenaa to:"}</p>
      <ul>
        <li>{"Gain unauthorized access to accounts, administrator areas, systems or private content."}</li>
        <li>{"Manipulate activity scores, rewards, payments or membership records, or automate abuse of the platform."}</li>
        <li>{"Submit illegal, harmful, threatening, discriminatory or infringing content, or disclose another person's private information."}</li>
        <li>{"Copy, distribute or commercially exploit platform content without permission, except where permitted by law."}</li>
        <li>{"Use the platform for impersonation, fraud or other unlawful conduct."}</li>
      </ul>
      <h2>{"Content and intellectual property"}</h2>
      <p>{"Tuvenaa's activity content, interface and branding are owned by or licensed to its operator. You receive a limited, personal, non-transferable right to use available content through your account."}</p>
      <p>{"If an activity permits submissions, you retain rights in your own content and grant us permission to store and process it as needed to deliver and assess the activity. Do not submit material you do not have permission to use. Content featuring fictional or AI-generated characters is for entertainment; no endorsement by a real celebrity is implied."}</p>
      <h2>{"Availability, changes and account restrictions"}</h2>
      <p>{"We work to keep the service accessible and secure. Maintenance, technical faults or content changes may interrupt availability. We may add, update or discontinue individual activities, but will explain material changes and address paid access that is not delivered fairly."}</p>
      <p>{"If we reasonably suspect account abuse, misuse or fraud, we may restrict access to protect users and the platform. Where appropriate, we will explain the action and offer a way to contact support for review. Account restrictions do not remove applicable consumer rights."}</p>
      <h2>{"Liability and consumer rights"}</h2>
      <p>{"We will provide services with reasonable care. To the extent permitted by law, we are not responsible for losses unrelated to our conduct or beyond our reasonable control. Nothing in these terms excludes liability or remedies that cannot legally be excluded, including rights relating to fraud, unfair practices, defective service or the protection of personal information."}</p>
      <h2>{"Changes, contact and complaints"}</h2>
      <p>{"Material changes to these terms will be communicated through the website or by email as appropriate. We will identify their effective date and will not retroactively remove rights attached to a completed purchase."}</p>
      <p>{"These terms are interpreted under the laws of Nigeria, without limiting mandatory consumer protections or access to competent courts and regulators."}</p>
      <p>{"For assistance, complaints, refunds or account closure, email "}<strong>{"legitupdate6@gmail.com"}</strong>{". We aim to acknowledge requests within two business days. If a consumer complaint remains unresolved, you may contact the Federal Competition and Consumer Protection Commission through "}<a href={"https://fccpc.gov.ng/"}>{"fccpc.gov.ng"}</a>{"."}</p>
      <p><Link href="/privacy">Privacy Notice</Link></p>
    </PolicyPage>
  );
}
