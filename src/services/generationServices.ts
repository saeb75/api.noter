import { CreateGenerationRequest } from "../types";
import axios from "axios";
const BASE_URL = process.env.BASE_URL;
const ADMIN_TOKEN = process.env.STRAPI_ADMIN_TOKEN;
import { Generation } from "../types";
export const generationServices = {
  createGeneration: async (data: CreateGenerationRequest): Promise<string> => {
    console.log("sending data to external API");

    const payload = {
      data: {
        users_permissions_user: data.users_permissions_user,
        title: data.title,
        description: data.description,
        icon: data.icon,
        state: data.state,
        transcript: data.transcript,
        summary: data.summary,
        flash_cards: data.flash_cards,
        input_link: data.input_link,
        type: data.type,
      },
    };

    console.log("payload", payload);

    try {
      const response = await axios.post(
        `${BASE_URL}/api/generations`,
        payload,

        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${ADMIN_TOKEN}`,
          },
        }
      );
      const result = await response.data;
      return result.data.documentId as string;
    } catch (error) {
      console.error("sending data to external API failed");

      //create a local generation record if external API fails
      console.log("creating local generation record...");

      const localGeneration = {
        id: Date.now().toString(),
        users_permissions_user: data.users_permissions_user,
        icon: data.icon,
        title: data.title,
        description: data.description,
        state: "PROCESSING",
        transcript: data.transcript,
        summary: data.summary,
        flash_cards: data.flash_cards,
        input_link: data.input_link,
        type: data.type,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      console.log("Local generation created successfully", localGeneration);
      return localGeneration.id as string;
    }
  },
  updateGeneration: async (
    updateData: CreateGenerationRequest,
    id: String
  ): Promise<Generation> => {
    const payload = {
      data: {
        users_permissions_user: updateData.users_permissions_user,
        title: updateData.title,
        description: updateData.description,
        icon: updateData.icon,
        state: updateData.state,
        transcript: updateData.transcript,
        summary: updateData.summary,
        flash_cards: updateData.flash_cards,
        input_link: updateData.input_link,
        type: updateData.type,
      },
    };
    console.log("updating generation with payload : ", payload);
    try {
      const response = await axios.put(
        `${BASE_URL}/api/generations/${id}`,
        payload,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${ADMIN_TOKEN}`,
          },
        }
      );
      const result = await response.data;
      return result.data as Generation;
    } catch (error) {
      console.error(error);
      throw new Error("Failed to update generation");
    }
  },
  getGenerations: async (userId: string) => {
    console.log("getting generations for user", userId);
    try {
      const { data } = await axios.get(
        `${BASE_URL}/api/generations?filters[users_permissions_user][id][$eq]=${userId}`,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${ADMIN_TOKEN}`,
          },
        }
      );

      return data.data as Generation[];
    } catch (error) {
      console.error("Failed to get generations");
      throw new Error("Failed to get generations");
    }
  },
};
