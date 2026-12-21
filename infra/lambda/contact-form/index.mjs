import { DynamoDBClient, TransactWriteItemsCommand } from '@aws-sdk/client-dynamodb'
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm'
import { contactHandler } from './aws.mjs'

const db = new DynamoDBClient({})
const ses = new SESv2Client({ maxAttempts: 1 })
const ssm = new SSMClient({})

export const handler = contactHandler(process.env, {
  fetch,
  getParameter: (input) => ssm.send(new GetParameterCommand(input)),
  transact: (input) => db.send(new TransactWriteItemsCommand(input)),
  sendEmail: (input) => ses.send(new SendEmailCommand(input)),
})
