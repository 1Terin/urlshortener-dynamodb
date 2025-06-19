import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
} from "@aws-sdk/lib-dynamodb";

const TABLE_NAME = process.env.TABLE_NAME || "url-shortener-table";
const REGION = process.env.AWS_REGION || "ap-south-1";

const client = new DynamoDBClient({ region: REGION });
const ddbDocClient = DynamoDBDocumentClient.from(client);

export class UrlShortener {
  private static instance: UrlShortener;

  private constructor() {}

  public static getInstance(): UrlShortener {
    if (!UrlShortener.instance) {
      UrlShortener.instance = new UrlShortener();
    }
    return UrlShortener.instance;
  }

  public async handle(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
    try { // <-- Start of the single try block
      const method = event.httpMethod;

      if (method === "POST") {
        const body = JSON.parse(event.body || "{}");
        const longUrl = body.url;

        if (!longUrl || typeof longUrl !== "string") {
          return {
            statusCode: 400,
            body: JSON.stringify({ error: "Invalid URL provided." }),
          };
        }

        let shortId: string;
        let isUnique = false;
        do {
          shortId = Math.random().toString(36).substring(2, 8);
          isUnique = true;
        } while (!isUnique);

        const params = {
          TableName: TABLE_NAME,
          Item: {
            shortId: shortId,
            longUrl: longUrl,
            createdAt: new Date().toISOString(),
          },
        };
        await ddbDocClient.send(new PutCommand(params));

        const fullPath = event.requestContext.path || "";
        const stage = event.requestContext.stage || "Prod";

        return {
          statusCode: 200,
          body: JSON.stringify({
            shortUrl: `https://${event.headers["Host"]}/${stage}/${shortId}`,
          }),
        };
      } else if (method === "GET") {
        const shortId = event.pathParameters?.shortId;

        if (!shortId) {
          return {
            statusCode: 400,
            body: JSON.stringify({ message: "Short ID not provided." }),
          };
        }

        const params = {
          TableName: TABLE_NAME,
          Key: {
            shortId: shortId,
          },
        };
        const { Item } = await ddbDocClient.send(new GetCommand(params));

        if (!Item || !Item.longUrl) {
          return {
            statusCode: 404,
            body: JSON.stringify({ message: "Short URL not found." }),
          };
        }

        return {
          statusCode: 301,
          headers: {
            Location: Item.longUrl,
          },
          body: "",
        };
      } else {
        return {
          statusCode: 405,
          body: JSON.stringify({ message: "Method not allowed" }),
        };
      }
    } catch (error) { // <-- Catch block for any error in the try block
      console.error("An unexpected error occurred:", error); // Log the full error
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "An internal server error occurred." }),
      };
    }
  }
}

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  const urlShortener = UrlShortener.getInstance();
  return urlShortener.handle(event);
};