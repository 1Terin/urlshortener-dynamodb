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

// Define standard CORS headers for JSON responses
const CORS_HEADERS_JSON = {
  'Access-Control-Allow-Origin': 'https://d2zu2ykca69gp3.cloudfront.net', // YOUR CLOUDFRONT DOMAIN
  'Access-Control-Allow-Methods': 'POST,GET,OPTIONS', // Include all methods your API supports
  'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token', // All headers your frontend might send
  'Content-Type': 'application/json'
};

// Define standard CORS headers for redirect responses (optional, but good for consistency)
const CORS_HEADERS_REDIRECT = {
  'Access-Control-Allow-Origin': 'https://d2zu2ykca69gp3.cloudfront.net', // YOUR CLOUDFRONT DOMAIN
  'Access-Control-Allow-Methods': 'POST,GET,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'
};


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
    try {
      const method = event.httpMethod;

      if (method === "POST") {
        const body = JSON.parse(event.body || "{}");
        const longUrl = body.url;

        if (!longUrl || typeof longUrl !== "string") {
          return {
            statusCode: 400,
            headers: CORS_HEADERS_JSON, // ADDED CORS HEADERS
            body: JSON.stringify({ error: "Invalid URL provided." }),
          };
        }

        let shortId: string;
        let isUnique = false;
        do {
          shortId = Math.random().toString(36).substring(2, 8);
          // IMPROVEMENT: Check for uniqueness in DynamoDB before confirming
          // For now, retaining original logic, but in production, you'd do a GetCommand here
          // to ensure the generated shortId doesn't already exist.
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

        const stage = event.requestContext.stage || "Prod";
        // Ensure Host header is present before using it
        const apiHost = event.headers.Host || event.headers.host; 

        return {
          statusCode: 200,
          headers: CORS_HEADERS_JSON, // ADDED CORS HEADERS
          body: JSON.stringify({
            shortUrl: `https://${apiHost}/${stage}/${shortId}`,
          }),
        };
      } else if (method === "GET") {
        const shortId = event.pathParameters?.shortId;

        if (!shortId) {
          return {
            statusCode: 400,
            headers: CORS_HEADERS_JSON, // ADDED CORS HEADERS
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
            headers: CORS_HEADERS_JSON, // ADDED CORS HEADERS
            body: JSON.stringify({ message: "Short URL not found." }),
          };
        }

        // For a 301 redirect, CORS headers are typically not strictly necessary
        // on the redirect response itself, as the browser is performing a navigation.
        // However, including Access-Control-Allow-Origin can sometimes help with
        // preflight checks if the redirect chain involves more complex scenarios.
        return {
          statusCode: 301,
          headers: {
            Location: Item.longUrl,
            ...CORS_HEADERS_REDIRECT // Optionally include minimal CORS headers for redirects
          },
          body: "",
        };
      } else {
        return {
          statusCode: 405,
          headers: CORS_HEADERS_JSON, // ADDED CORS HEADERS
          body: JSON.stringify({ message: "Method not allowed" }),
        };
      }
    } catch (error) {
      console.error("An unexpected error occurred:", error);
      return {
        statusCode: 500,
        headers: CORS_HEADERS_JSON, // ADDED CORS HEADERS for error responses
        body: JSON.stringify({ error: "An internal server error occurred.", details: (error as Error).message }),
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