
/**
 * BEAST System 3.0
 * Unified Resident Services Engine
 *
 * File: src/api/routes/resident.routes.ts
 *
 * Division: 001 - Resident Identity
 *
 * REST API endpoints for resident lifecycle management.
 */

import type {
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
} from "fastify";

import {
  ResidentService,
  ResidentServiceError,
} from "../../services/resident.service";

import {
  residentIdSchema,
} from "../../validation/resident.schema";

// --------------------------------------------------
// 1. AUTHENTICATED ACTOR CONTEXT
// --------------------------------------------------

export interface AuthenticatedActor {
  id: string;
  organizationId: string;
  permissions: string[];
}

declare module "fastify" {
  interface FastifyRequest {
    actor?: AuthenticatedActor;
  }
}

// --------------------------------------------------
// 2. ROUTE DEPENDENCIES
// --------------------------------------------------

export interface ResidentRouteOptions {
  residentService: ResidentService;
  authenticate: (
    request: FastifyRequest,
    reply: FastifyReply
  ) => Promise<void>;
}

// --------------------------------------------------
// 3. AUTHORIZATION HELPER
// --------------------------------------------------

function requirePermission(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: string
): boolean {
  const actor = request.actor;

  if (!actor) {
    void reply.code(401).send({
      success: false,
      error: {
        code: "UNAUTHENTICATED",
        message: "Authentication is required",
      },
      timestamp: new Date().toISOString(),
    });

    return false;
  }

  if (!actor.permissions.includes(permission)) {
    void reply.code(403).send({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "Insufficient permissions",
      },
      timestamp: new Date().toISOString(),
    });

    return false;
  }

  return true;
}

// --------------------------------------------------
// 4. ERROR HANDLER
// --------------------------------------------------

function handleError(
  error: unknown,
  reply: FastifyReply
) {
  if (error instanceof ResidentServiceError) {
    const status =
      error.code === "RESIDENT_NOT_FOUND"
        ? 404
        : error.code.startsWith("INVALID_")
          ? 400
          : 409;

    return reply.code(status).send({
      success: false,
      error: {
        code: error.code,
        message: error.message,
      },
      timestamp: new Date().toISOString(),
    });
  }

  requestLogger(error);

  return reply.code(500).send({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "The request could not be completed",
    },
    timestamp: new Date().toISOString(),
  });
}

function requestLogger(error: unknown): void {
  // Replace with the configured structured logger.
  console.error("Resident API error", error);
}

// --------------------------------------------------
// 5. REGISTER RESIDENT ROUTES
// --------------------------------------------------

export async function registerResidentRoutes(
  app: FastifyInstance,
  options: ResidentRouteOptions
): Promise<void> {
  const { residentService, authenticate } = options;

  // ----------------------------------------------
  // CREATE RESIDENT
  // POST /api/v1/residents
  // ----------------------------------------------

  app.post(
    "/api/v1/residents",
    {
      preHandler: authenticate,
    },
    async (request, reply) => {
      if (
        !requirePermission(
          request,
          reply,
          "resident:create"
        )
      ) return;

      try {
        const resident =
          await residentService.createResident(
            request.body as never,
            request.actor!.id
          );

        return reply.code(201).send({
          success: true,
          data: resident,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        return handleError(error, reply);
      }
    }
  );

  // ----------------------------------------------
  // GET RESIDENT
  // GET /api/v1/residents/:id
  // ----------------------------------------------

  app.get<{ Params: { id: string } }>(
    "/api/v1/residents/:id",
    {
      preHandler: authenticate,
    },
    async (request, reply) => {
      if (
        !requirePermission(
          request,
          reply,
          "resident:read"
        )
      ) return;

      const idValidation =
        residentIdSchema.safeParse(request.params.id);

      if (!idValidation.success) {
        return reply.code(400).send({
          success: false,
          error: {
            code: "INVALID_RESIDENT_ID",
            message: "Resident ID must be a valid UUID",
          },
          timestamp: new Date().toISOString(),
        });
      }

      try {
        const resident =
          await residentService.getResident(
            idValidation.data,
            request.actor!.id
          );

        return reply.send({
          success: true,
          data: resident,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        return handleError(error, reply);
      }
    }
  );

  // ----------------------------------------------
  // UPDATE RESIDENT
  // PATCH /api/v1/residents/:id
  // ----------------------------------------------

  app.patch<{ Params: { id: string } }>(
    "/api/v1/residents/:id",
    {
      preHandler: authenticate,
    },
    async (request, reply) => {
      if (
        !requirePermission(
          request,
          reply,
          "resident:update"
        )
      ) return;

      const idValidation =
        residentIdSchema.safeParse(request.params.id);

      if (!idValidation.success) {
        return reply.code(400).send({
          success: false,
          error: {
            code: "INVALID_RESIDENT_ID",
            message: "Invalid resident identifier",
          },
          timestamp: new Date().toISOString(),
        });
      }

      try {
        const resident =
          await residentService.updateResident(
            idValidation.data,
            request.body as never,
            request.actor!.id
          );

        return reply.send({
          success: true,
          data: resident,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        return handleError(error, reply);
      }
    }
  );

  // ----------------------------------------------
  // ARCHIVE RESIDENT
  // POST /api/v1/residents/:id/archive
  // ----------------------------------------------

  app.post<{ Params: { id: string } }>(
    "/api/v1/residents/:id/archive",
    {
      preHandler: authenticate,
    },
    async (request, reply) => {
      if (
        !requirePermission(
          request,
          reply,
          "resident:archive"
        )
      ) return;

      const idValidation =
        residentIdSchema.safeParse(request.params.id);

      if (!idValidation.success) {
        return reply.code(400).send({
          success: false,
          error: {
            code: "INVALID_RESIDENT_ID",
            message: "Invalid resident identifier",
          },
          timestamp: new Date().toISOString(),
        });
      }

      try {
        await residentService.archiveResident(
          idValidation.data,
          request.actor!.id
        );

        return reply.send({
          success: true,
          data: {
            residentId: idValidation.data,
            status: "archived",
          },
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        return handleError(error, reply);
      }
    }
  );
}
