// Spec 027. The same-origin form is opt-in. Mail addresses are deployment
// inputs. The key itself is read by the receiver, never by CDK.
import * as cdk from 'aws-cdk-lib'
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront'
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins'
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as lambda from 'aws-cdk-lib/aws-lambda'
import * as logs from 'aws-cdk-lib/aws-logs'
import { Construct } from 'constructs'
import { join } from 'node:path'

const HASH_PARAMETER = '/obsidian-cube/contact/hash-key'
const TURNSTILE_PARAMETER = '/obsidian-cube/contact/turnstile-secret'
const { domain, mailbox } = require('./mailbox.cjs') as { domain: RegExp; mailbox(value: unknown, key: string): string }

interface ContactFormProps {
  siteDomains: string[]
  sitekey: unknown
  sender: unknown
  recipient: unknown
}

export class ContactForm extends Construct {
  readonly origin: cloudfront.IOrigin

  constructor(scope: Construct, id: string, props: ContactFormProps) {
    super(scope, id)
    const { siteDomains } = props
    if (!Array.isArray(siteDomains) || !siteDomains.length ||
        !siteDomains.every((host) => typeof host === 'string' && host.length <= 253 && domain.test(host))) {
      throw new Error('contactForm needs valid siteDomains')
    }
    // Cloudflare's always-pass test keys must never enter the live stack.
    const sitekey = props.sitekey
    if (typeof sitekey !== 'string' || !/^0x[A-Za-z0-9_-]{18,128}$/.test(sitekey)) {
      throw new Error('turnstileSitekey must be a production sitekey')
    }
    const sender = mailbox(props.sender, 'contactSender')
    const recipient = mailbox(props.recipient, 'contactRecipient')

    // Four transactional updates use eight write units per submission:
    // three hourly limits and a one-time proof identifier.
    const counters = new dynamodb.Table(this, 'Counters', {
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      timeToLiveAttribute: 'expires',
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      maxReadRequestUnits: 12,
      maxWriteRequestUnits: 12,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    })

    const fn = new lambda.Function(this, 'Function', {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(join(__dirname, '..', 'lambda', 'contact-form'), { exclude: ['*.test.mjs'] }),
      memorySize: 128,
      timeout: cdk.Duration.seconds(10),
      reservedConcurrentExecutions: 2,
      logGroup: new logs.LogGroup(this, 'LogGroup', {
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      }),
      environment: {
        ORIGINS: JSON.stringify(siteDomains.map((host) => 'https://' + host)),
        CONTACT_SENDER: sender,
        CONTACT_RECIPIENT: recipient,
        COUNTERS_TABLE: counters.tableName,
        TURNSTILE_SITEKEY: sitekey,
        TURNSTILE_PARAMETER,
        HASH_PARAMETER,
      },
    })

    const stack = cdk.Stack.of(this)
    fn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['ssm:GetParameter'],
      resources: [HASH_PARAMETER, TURNSTILE_PARAMETER].map((name) =>
        stack.formatArn({ service: 'ssm', resource: 'parameter' + name }),
      ),
    }))
    fn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['dynamodb:UpdateItem'],
      resources: [counters.tableArn],
      conditions: { 'ForAnyValue:StringEquals': { 'dynamodb:EnclosingOperation': ['TransactWriteItems'] } },
    }))
    // SES can verify either the exact sender or its domain. In both cases
    // pin From and every envelope destination, including Cc and Bcc.
    fn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['ses:SendEmail'],
      resources: [sender, sender.split('@')[1]].map((identity) =>
        stack.formatArn({ service: 'ses', resource: 'identity', resourceName: identity }),
      ),
      conditions: {
        StringEquals: { 'ses:FromAddress': sender },
        'ForAllValues:StringEquals': { 'ses:Recipients': [recipient] },
        Null: { 'ses:Recipients': 'false' },
      },
    }))

    const url = fn.addFunctionUrl({ authType: lambda.FunctionUrlAuthType.AWS_IAM })
    this.origin = origins.FunctionUrlOrigin.withOriginAccessControl(url)
  }
}
