
import {
  FastifyInstance,
  FastifyReply,
  FastifyRequest
} from "fastify";

import {
  HouseholdService
} from "../../services/household.service";

import {
  householdIdSchema
} from "../../validation/household.schema";

type ActorContext = {
  id: string;
  permissions: string[];
};

declare module "fastify" {
  interface FastifyRequest {
    actor?: ActorContext;
  }
}

type HouseholdRouteDependencies = {
  householdService: HouseholdService;
  authenticate: (
    request: FastifyRequest,
    reply: FastifyReply
  ) => Promise<void>;
};

class HouseholdServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "HouseholdServiceError";
  }
}

function requirePermission(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: string
): boolean {
  if (!request.actor) {
    reply.code(401).send({
      success: false,
      error: "Authentication required"
    });
    return false;
  }

  if (!request.actor.permissions.includes(permission)) {
    reply.code(403).send({
      success: false,
      error: "Insufficient permissions"
    });
    return false;
  }

  return true;
}

function handleHouseholdError(
  error: unknown,
  reply: FastifyReply
) {
  if (error instanceof HouseholdServiceError) {
    const statusCode =
      error.code === "NOT_FOUND" ? 404 :
      error.code === "VALIDATION_ERROR" ? 400 :
      error.code === "FORBIDDEN" ? 403 :
      409;

    return reply.code(statusCode).send({
      success: false,
      error: error.message,
      code: error.code
    });
  }

  if (
    error instanceof Error &&
    error.name === "ZodError"
  ) {
    return reply.code(400).send({
      success: false,
      error: "Household validation failed"
    });
  }

  requestSafeLog(error);

  return reply.code(500).send({
    success: false,
    error: "An internal server error occurred"
  });
}

function requestSafeLog(error: unknown): void {
  // Replace with the organization's structured,
  // privacy-safe logging service in production.
  const message =
    error instanceof Error ? error.message : "Unknown error";

  // Do not log household records or resident PII.
  console.error("Household API error:", message);
}

export async function registerHouseholdRoutes(
  app: FastifyInstance,
  dependencies: HouseholdRouteDependencies
): Promise<void> {
  const { householdService, authenticate } = dependencies;

  app.post(
    "/api/v1/households",
    {
      preHandler: authenticate
    },
    async (request, reply) => {
      if (
        !requirePermission(
          request,
          reply,
          "households:create"
        )
      ) return;

      try {
        const household = await householdService.createHousehold(
          request.body as never,
          request.actor!.id
        );

        return reply.code(201).send({
          success: true,
          data: household
        });
      } catch (error) {
        return handleHouseholdError(error, reply);
      }
    }
  );

  app.get(
    "/api/v1/households/:id",
    {
      preHandler: authenticate
    },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply
    ) => {
      if (
        !requirePermission(
          request,
          reply,
          "households:read"
        )
      ) return;

      try {
        const parsed = householdIdSchema.parse(
          request.params.id
        );

        const household = await householdService.getHousehold(
          parsed,
          request.actor!.id
        );

        return reply.send({
          success: true,
          data: household
        });
      } catch (error) {
        return handleHouseholdError(error, reply);
      }
    }
  );

  app.patch(
    "/api/v1/households/:id",
    {
      preHandler: authenticate
    },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply
    ) => {
      if (
        !requirePermission(
          request,
          reply,
          "households:update"
        )
      ) return;

      try {
        const parsed = householdIdSchema.parse(
          request.params.id
        );

        const household = await householdService.updateHousehold(
          parsed,
          request.body as never,
          request.actor!.id
        );

        return reply.send({
          success: true,
          data: household
        });
      } catch (error) {
        return handleHouseholdError(error, reply);
      }
    }
  );

  app.post(
    "/api/v1/households/assessments",
    {
      preHandler: authenticate
    },
    async (request, reply) => {
      if (
        !requirePermission(
          request,
          reply,
          "households:assess"
        )
      ) return;

      try {
        const assessment =
          await householdService.createAssessment(
            request.body as never,
            request.actor!.id
          );

        return reply.code(201).send({
          success: true,
          data: assessment
        });
      } catch (error) {
        return handleHouseholdError(error, reply);
      }
    }
  );
}
