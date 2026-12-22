"use client";

import { readApiJson } from "@/lib/api-response";
import { UPLOAD_SIZE_LIMIT_MESSAGE } from "@/shared/upload-limits";
import React, { useEffect, useRef, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { ShimmerSkeleton } from '@/components/ui/dashboard-loading-skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Download,
  ExternalLink,
  FileText,
  Video,
  Image as ImageIcon,
  Link as LinkIcon,
  Search,
  Filter,
  Clock,
  CheckCircle,
  User,
  Users,
  Send,
  Upload,
  MessageCircle,
  Plus,
  RefreshCw
} from 'lucide-react';

interface Resource {
  id: number;
  title: string;
  description?: string;
  mcqSummary?: string;
  type: string;
  fileUrl?: string;
  linkUrl?: string;
  fileName?: string;
  fileSize?: number;
  program: string;
  subject: string;
  grade: string;
  isStudentSpecific: boolean;
  isRequired?: boolean;
  assignmentId?: number;
  assignmentTitle?: string;
  assignmentSubject?: string;
  assignedAt?: string;
  viewedAt?: string;
  createdAt: string;
}

interface Teacher {
  id: number;
  name: string;
  email: string;
  programs: string[];
  program: string;
  assignedAt: string;
}

interface StudentSubmission {
  id: number;
  title: string;
  description?: string;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  submittedAt: string;
  updatedAt: string;
  teachers: Teacher[];
  teacherRemarks: Array<{
    id: number;
    remark: string;
    createdAt: string;
    updatedAt: string;
    teacher: {
      id: number;
      name: string;
      email: string;
    };
  }>;
}

interface ResourceLibraryProps {
  studentEmail: string;
}

const MCQ_CONFIG_MARKERS = [
  ["[MCQ_TEST_CONFIG_V1]", "[/MCQ_TEST_CONFIG_V1]"],
  ["[MCQ_TEMPLATE_CONFIG_V1]", "[/MCQ_TEMPLATE_CONFIG_V1]"],
] as const;

const cleanStudentVisibleText = (value?: string | null) => {
  if (!value) return "";
  let cleaned = value;
  MCQ_CONFIG_MARKERS.forEach(([startMarker, endMarker]) => {
    const start = cleaned.indexOf(startMarker);
    if (start === -1) return;
    const end = cleaned.indexOf(endMarker, start + startMarker.length);
    cleaned = end === -1
      ? cleaned.slice(0, start)
      : `${cleaned.slice(0, start)} ${cleaned.slice(end + endMarker.length)}`;
  });
  return cleaned.trim();
};

const getResourceSummary = (resource: Resource) =>
  cleanStudentVisibleText(resource.mcqSummary || resource.description || "");

const getResourceTypeLabel = (type: string) =>
  type === "mcq_template" ? "MCQ + PDF" : type;

export default function ResourceLibrary({ studentEmail }: ResourceLibraryProps) {
  const { toast } = useToast();
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [resourcesError, setResourcesError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');

  // Student submissions state
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);
  const [viewingResourceIds, setViewingResourceIds] = useState<Set<number>>(new Set());
  
  // Submission form state
  const [submissionTitle, setSubmissionTitle] = useState('');
  const [submissionDescription, setSubmissionDescription] = useState('');
  const [submissionContent, setSubmissionContent] = useState('');
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);
  const [selectedTeachers, setSelectedTeachers] = useState<number[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInFlightRef = useRef(false);
  const [showSubmissionDialog, setShowSubmissionDialog] = useState(false);
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);

  const resetSubmissionForm = () => {
    setSubmissionTitle('');
    setSubmissionDescription('');
    setSubmissionContent('');
    setSubmissionFile(null);
    setSelectedTeachers([]);
  };

  const submissionDraftStorageKey = `aes:student:resource-submission:draft:${studentEmail}`;

  const restoreSubmissionDraft = () => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(submissionDraftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        title?: string;
        description?: string;
        content?: string;
        teacherIds?: number[];
      };
      setSubmissionTitle(parsed.title || '');
      setSubmissionDescription(parsed.description || '');
      setSubmissionContent(parsed.content || '');
      setSelectedTeachers(parsed.teacherIds || []);
      setSubmissionFile(null);
    } catch {
      // Ignore malformed draft payloads.
    }
  };

  const clearSubmissionDraft = () => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(submissionDraftStorageKey);
  };

  const hasUnsavedSubmissionDraft = Boolean(
    submissionTitle.trim() ||
    submissionDescription.trim() ||
    submissionContent.trim() ||
    submissionFile ||
    selectedTeachers.length > 0
  );

  const openSubmissionDialog = () => {
    restoreSubmissionDraft();
    setShowSubmissionDialog(true);
  };

  const discardSubmissionChanges = () => {
    clearSubmissionDraft();
    resetSubmissionForm();
    setShowSubmissionDialog(false);
    setIsDiscardDialogOpen(false);
  };

  const handleSubmissionDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && hasUnsavedSubmissionDraft && !isSubmitting) {
      setIsDiscardDialogOpen(true);
      return;
    }
    if (!nextOpen) {
      clearSubmissionDraft();
      resetSubmissionForm();
    }
    setShowSubmissionDialog(nextOpen);
  };

  const fetchResources = async () => {
    if (!studentEmail) return;
    try {
      setLoading(true);
      setResourcesError(null);
      const response = await fetch(`/api/student/resources?studentEmail=${encodeURIComponent(studentEmail)}`);
      const data = await readApiJson(response);
      
      if (data.success) {
        setResources(data.resources);
      } else {
        throw new Error(data.error || 'Failed to fetch resources');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch resources';
      setResourcesError(message);
      console.error('Error fetching resources:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!(showSubmissionDialog && hasUnsavedSubmissionDraft)) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [showSubmissionDialog, hasUnsavedSubmissionDraft]);

  useEffect(() => {
    if (!(showSubmissionDialog && hasUnsavedSubmissionDraft)) return;
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(
        submissionDraftStorageKey,
        JSON.stringify({
          title: submissionTitle,
          description: submissionDescription,
          content: submissionContent,
          teacherIds: selectedTeachers,
        })
      );
    } catch {
      // Ignore storage errors.
    }
  }, [
    showSubmissionDialog,
    hasUnsavedSubmissionDraft,
    submissionTitle,
    submissionDescription,
    submissionContent,
    selectedTeachers,
    submissionDraftStorageKey,
  ]);

  const fetchTeachersAndSubmissions = async () => {
    if (!studentEmail) return;
    
    try {
      setSubmissionsLoading(true);
      setSubmissionsError(null);
      
      // Fetch teachers
      const teachersResponse = await fetch(`/api/student/teachers?studentEmail=${encodeURIComponent(studentEmail)}`);
      const teachersData = await readApiJson(teachersResponse);
      
      if (teachersData.success) {
        setTeachers(teachersData.teachers);
      } else {
        throw new Error(teachersData.error || 'Failed to fetch teachers');
      }
      
      // Fetch submissions
      const submissionsResponse = await fetch(`/api/student/submissions/resources?studentEmail=${encodeURIComponent(studentEmail)}`);
      const submissionsData = await readApiJson(submissionsResponse);
      
      if (submissionsData.success) {
        setSubmissions(submissionsData.submissions);
      } else {
        throw new Error(submissionsData.error || 'Failed to fetch submissions');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch submissions';
      setSubmissionsError(message);
      console.error('Error fetching teachers and submissions:', error);
    } finally {
      setSubmissionsLoading(false);
    }
  };

  useEffect(() => {
    if (!studentEmail) return;
    fetchResources();
    fetchTeachersAndSubmissions();
  }, [studentEmail]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mark resource as viewed
  const markAsViewed = async (resourceId: number) => {
    if (resources.find(r => r.id === resourceId)?.viewedAt) return;
    if (viewingResourceIds.has(resourceId)) return;
    
    try {
      setViewingResourceIds((prev) => {
        const next = new Set(prev);
        next.add(resourceId);
        return next;
      });
      await fetch('/api/student/resources/view', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          studentEmail,
          resourceId
        })
      });

      // Update local state
      setResources(prev => prev.map(r => 
        r.id === resourceId 
          ? { ...r, viewedAt: new Date().toISOString() }
          : r
      ));
    } catch (error) {
      console.error('Error marking resource as viewed:', error);
    } finally {
      setViewingResourceIds((prev) => {
        const next = new Set(prev);
        next.delete(resourceId);
        return next;
      });
    }
  };

  // Handle submission creation
  const handleSubmission = async () => {
    if (submissionInFlightRef.current || isSubmitting) return;
    if (!submissionTitle.trim() || selectedTeachers.length === 0) {
      return;
    }

    submissionInFlightRef.current = true;
    setIsSubmitting(true);
    try {
      let fileUrl = null;
      
      // Upload file if provided
      if (submissionFile) {
        try {
          // Use server-side upload directly (presigned URLs have issues with R2)
          const formData = new FormData();
          formData.append('file', submissionFile);
          formData.append('studentId', '0');
          formData.append('assignmentId', '0'); // Resource library doesn't need assignment
          
          const uploadResponse = await fetch('/api/upload-r2', {
            method: 'POST',
            body: formData,
          });
          
          const uploadData = await readApiJson(uploadResponse, {
            payloadTooLargeMessage: UPLOAD_SIZE_LIMIT_MESSAGE,
          });
          
          if (uploadData.success) {
            fileUrl = uploadData.fileUrl;
          } else {
            console.error('Upload failed:', uploadData);
            throw new Error(`Upload failed: ${uploadData.error || 'Unknown error'}`);
          }
        } catch (uploadError) {
          console.error('File upload failed:', uploadError);
          throw uploadError;
        }
      }
      
      // Create submission
      const submissionResponse = await fetch('/api/student/submissions/resources', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          studentEmail,
          title: submissionTitle,
          description: submissionDescription,
          content: submissionContent,
          fileUrl,
          fileName: submissionFile?.name,
          fileSize: submissionFile?.size,
          teacherIds: selectedTeachers,
        }),
      });
      
      const submissionData = await readApiJson(submissionResponse);
      
      if (submissionData.success) {
        // Reset form
        clearSubmissionDraft();
        resetSubmissionForm();
        setShowSubmissionDialog(false);
        
        // Refresh submissions
        await fetchTeachersAndSubmissions();
        toast({
          title: "Submission sent",
          description: "Your work was submitted to the selected teachers.",
          className: "border-green-500 bg-green-50 text-green-900",
        });
      } else {
        console.error('Submission failed:', submissionData.error);
        toast({
          variant: "destructive",
          title: "Submission failed",
          description: submissionData.error || "Unable to submit right now. Please try again.",
        });
      }
    } catch (error) {
      console.error('Error creating submission:', error);
      toast({
        variant: "destructive",
        title: "Submission failed",
        description: error instanceof Error ? error.message : "Unable to submit right now. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
      submissionInFlightRef.current = false;
    }
  };

  // Handle teacher selection
  const handleTeacherSelection = (teacherId: number, checked: boolean) => {
    if (checked) {
      setSelectedTeachers(prev => [...prev, teacherId]);
    } else {
      setSelectedTeachers(prev => prev.filter(id => id !== teacherId));
    }
  };

  // Get resource icon
  const getResourceIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'document':
        return <FileText className="h-5 w-5 text-blue-500" />;
      case 'video':
        return <Video className="h-5 w-5 text-red-500" />;
      case 'image':
        return <ImageIcon className="h-5 w-5 text-green-500" />;
      case 'link':
        return <LinkIcon className="h-5 w-5 text-purple-500" />;
      default:
        return <FileText className="h-5 w-5 text-gray-500" />;
    }
  };

  // Format file size
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
  };

  // Filter resources
  const filteredResources = resources.filter(resource => {
    const visibleDescription = getResourceSummary(resource).toLowerCase();
    const matchesSearch = resource.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         visibleDescription.includes(searchTerm.toLowerCase()) ||
                         resource.assignmentTitle?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = selectedType === 'all' || resource.type === selectedType;
    const matchesSubject = selectedSubject === 'all' || resource.subject === selectedSubject;
    
    return matchesSearch && matchesType && matchesSubject;
  });

  // Get unique values for filters
  const uniqueTypes = [...new Set(resources.map(r => r.type))];
  const uniqueSubjects = [...new Set(resources.map(r => r.subject))];

  // Separate resources by category
  const generalResources = filteredResources.filter(r => !r.assignmentTitle && !r.isStudentSpecific);
  const studentSpecificResources = filteredResources.filter(r => r.isStudentSpecific);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={`resource-loading-${index}`}>
              <CardHeader className="space-y-3">
                <ShimmerSkeleton className="h-5 w-2/3" />
                <ShimmerSkeleton className="h-4 w-full" />
              </CardHeader>
              <CardContent className="space-y-3">
                <ShimmerSkeleton className="h-4 w-1/2" />
                <ShimmerSkeleton className="h-4 w-full" />
                <ShimmerSkeleton className="h-9 w-full rounded-lg" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Search and Filters */}
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold mb-1 text-slate-900">Resource Library</h2>
          <p className="text-xs sm:text-sm text-gray-600">Access study materials, documents, and resources</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search resources..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 w-full sm:w-64 text-sm"
            />
          </div>
          
          <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-3 py-2 border rounded-md bg-white text-xs sm:text-sm w-full sm:w-auto"
            >
              <option value="all">All Types</option>
              {uniqueTypes.map(type => (
                <option key={type} value={type}>{getResourceTypeLabel(type)}</option>
              ))}
            </select>
            
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-3 py-2 border rounded-md bg-white text-xs sm:text-sm w-full sm:w-auto"
            >
              <option value="all">All Subjects</option>
              {uniqueSubjects.map(subject => (
                <option key={subject} value={subject}>{subject}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {resourcesError && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-red-700">{resourcesError}</p>
              <Button variant="outline" size="sm" onClick={fetchResources}>
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Resource Categories */}
      <Tabs defaultValue="personal" className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="inline-flex h-auto p-1 bg-slate-100 flex-wrap sm:flex-nowrap gap-1 w-full sm:w-auto min-w-full sm:min-w-0">
            <TabsTrigger value="personal" className="text-xs sm:text-sm py-1.5 px-3 flex-1 sm:flex-initial">
              Personal Resources ({studentSpecificResources.length})
            </TabsTrigger>
            <TabsTrigger value="general" className="text-xs sm:text-sm py-1.5 px-3 flex-1 sm:flex-initial">
              General Resources ({generalResources.length})
            </TabsTrigger>
            <TabsTrigger value="submissions" className="text-xs sm:text-sm py-1.5 px-3 flex-1 sm:flex-initial">
              My Submissions ({submissions.length})
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Personal Resources */}
        <TabsContent value="personal" className="space-y-4">
          {studentSpecificResources.length === 0 ? (
            <div className="text-center py-12 text-gray-500 text-sm">
              No personal resources assigned.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {studentSpecificResources.map((resource) => {
                const resourceSummary = getResourceSummary(resource);
                const isMcqTemplate = resource.type === "mcq_template";
                return (
                <Card key={resource.id} className="hover:shadow-lg transition-shadow border-blue-200 flex flex-col justify-between">
                  <CardHeader className="pb-3 p-4 sm:p-6">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <div className="mt-0.5 shrink-0">
                          {getResourceIcon(resource.type)}
                        </div>
                        <CardTitle className="text-base sm:text-lg leading-tight break-words">{resource.title}</CardTitle>
                      </div>
                      <Badge variant="default" className="bg-blue-600 text-xs shrink-0">
                        Personal
                      </Badge>
                    </div>
                    
                    {resourceSummary && (
                      <p className="text-xs sm:text-sm text-gray-600 mt-2 line-clamp-3">{resourceSummary}</p>
                    )}
                  </CardHeader>
                  
                  <CardContent className="space-y-3 p-4 sm:p-6 pt-0">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="outline" className="text-xs">
                        {resource.subject}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {getResourceTypeLabel(resource.type)}
                      </Badge>
                    </div>
                    
                    {resource.fileSize && (
                      <div className="text-xs text-gray-500">
                        Size: {formatFileSize(resource.fileSize)}
                      </div>
                    )}
                    
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      {resource.fileUrl && !isMcqTemplate && (
                        <Button
                          size="sm"
                          disabled={viewingResourceIds.has(resource.id)}
                          onClick={() => {
                            markAsViewed(resource.id);
                            window.open(resource.fileUrl, '_blank');
                          }}
                          className="flex-1 w-full text-xs sm:text-sm"
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                      )}
                      {resource.linkUrl && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={viewingResourceIds.has(resource.id)}
                          onClick={() => {
                            markAsViewed(resource.id);
                            window.open(resource.linkUrl, '_blank');
                          }}
                          className="flex-1 w-full text-xs sm:text-sm"
                        >
                          <ExternalLink className="h-4 w-4 mr-1" />
                          Open Link
                        </Button>
                      )}
                    </div>
                    
                    <div className="flex items-center justify-between text-xs text-gray-500 pt-1 border-t border-slate-100">
                      <div>
                        Assigned: {new Date(resource.assignedAt || resource.createdAt).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-1">
                        {resource.viewedAt ? (
                          <>
                            <CheckCircle className="h-3 w-3 text-green-500" />
                            <span>Viewed</span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3 text-amber-500" />
                            <span>Not viewed</span>
                          </>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )})}
            </div>
          )}
        </TabsContent>

        {/* General Resources */}
        <TabsContent value="general" className="space-y-4">
          {generalResources.length === 0 ? (
            <div className="text-center py-12 text-gray-500 text-sm">
              No general resources available.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {generalResources.map((resource) => {
                const resourceSummary = getResourceSummary(resource);
                const isMcqTemplate = resource.type === "mcq_template";
                return (
                <Card key={resource.id} className="hover:shadow-lg transition-shadow flex flex-col justify-between">
                  <CardHeader className="pb-3 p-4 sm:p-6">
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5 shrink-0">
                        {getResourceIcon(resource.type)}
                      </div>
                      <CardTitle className="text-base sm:text-lg leading-tight break-words">{resource.title}</CardTitle>
                    </div>
                    
                    {resourceSummary && (
                      <p className="text-xs sm:text-sm text-gray-600 mt-2 line-clamp-3">{resourceSummary}</p>
                    )}
                  </CardHeader>
                  
                  <CardContent className="space-y-3 p-4 sm:p-6 pt-0">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="outline" className="text-xs">
                        {resource.subject}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {getResourceTypeLabel(resource.type)}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {resource.program}
                      </Badge>
                    </div>
                    
                    {resource.fileSize && (
                      <div className="text-xs text-gray-500">
                        Size: {formatFileSize(resource.fileSize)}
                      </div>
                    )}
                    
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      {resource.fileUrl && !isMcqTemplate && (
                        <Button
                          size="sm"
                          disabled={viewingResourceIds.has(resource.id)}
                          onClick={() => {
                            markAsViewed(resource.id);
                            window.open(resource.fileUrl, '_blank');
                          }}
                          className="flex-1 w-full text-xs sm:text-sm"
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                      )}
                      {resource.linkUrl && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={viewingResourceIds.has(resource.id)}
                          onClick={() => {
                            markAsViewed(resource.id);
                            window.open(resource.linkUrl, '_blank');
                          }}
                          className="flex-1 w-full text-xs sm:text-sm"
                        >
                          <ExternalLink className="h-4 w-4 mr-1" />
                          Open Link
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )})}
            </div>
          )}
        </TabsContent>

        {/* Student Submissions */}
        <TabsContent value="submissions" className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-slate-900">Submit to Teachers</h3>
              <p className="text-xs sm:text-sm text-gray-600">Share your work and get feedback from your teachers</p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button variant="outline" size="sm" onClick={fetchTeachersAndSubmissions} disabled={submissionsLoading} className="text-xs sm:text-sm">
                <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${submissionsLoading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            <Dialog open={showSubmissionDialog} onOpenChange={handleSubmissionDialogOpenChange}>
              <DialogTrigger asChild>
                <Button size="sm" onClick={openSubmissionDialog} className="text-xs sm:text-sm">
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  New Submission
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 rounded-xl">
                <DialogHeader>
                  <DialogTitle className="text-lg sm:text-xl">Submit Work to Teachers</DialogTitle>
                </DialogHeader>
                
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <Label htmlFor="title" className="text-xs sm:text-sm font-medium">Title *</Label>
                    <Input
                      id="title"
                      placeholder="Enter submission title"
                      value={submissionTitle}
                      onChange={(e) => setSubmissionTitle(e.target.value)}
                      className="text-sm"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="description" className="text-xs sm:text-sm font-medium">Description</Label>
                    <Input
                      id="description"
                      placeholder="Brief description (optional)"
                      value={submissionDescription}
                      onChange={(e) => setSubmissionDescription(e.target.value)}
                      className="text-sm"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="content" className="text-xs sm:text-sm font-medium">Content</Label>
                    <Textarea
                      id="content"
                      placeholder="Write your content here..."
                      value={submissionContent}
                      onChange={(e) => setSubmissionContent(e.target.value)}
                      rows={4}
                      className="text-sm"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="file" className="text-xs sm:text-sm font-medium">Attach File (Optional)</Label>
                    <Input
                      id="file"
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.jpg,.png,.ppt,.pptx,.xlsx"
                      onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                      className="text-xs sm:text-sm"
                    />
                    <p className="text-xs text-gray-500">
                      Supported: PDF, DOC, DOCX, TXT, JPG, PNG, PPT, PPTX, XLSX (Max 10MB)
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-xs sm:text-sm font-medium">Select Teachers * (At least one required)</Label>
                    <div className="border rounded-lg p-3 space-y-2 max-h-40 overflow-y-auto bg-slate-50">
                      {teachers.map((teacher) => (
                        <div key={teacher.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`teacher-${teacher.id}`}
                            checked={selectedTeachers.includes(teacher.id)}
                            onCheckedChange={(checked) => 
                              handleTeacherSelection(teacher.id, checked as boolean)
                            }
                          />
                          <Label 
                            htmlFor={`teacher-${teacher.id}`}
                            className="text-xs sm:text-sm cursor-pointer flex-1"
                          >
                            {teacher.name}
                            <span className="text-gray-500 ml-1">({teacher.program})</span>
                          </Label>
                        </div>
                      ))}
                      {teachers.length === 0 && (
                        <p className="text-xs sm:text-sm text-gray-500">No teachers found.</p>
                      )}
                    </div>
                  </div>
                </div>
                
                <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
                  <Button
                    onClick={handleSubmission}
                    disabled={isSubmitting || !submissionTitle.trim() || selectedTeachers.length === 0}
                    className="w-full sm:w-auto"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        Submit to Teachers
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            </div>
          </div>

          {submissionsError && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-red-700">{submissionsError}</p>
                  <Button variant="outline" size="sm" onClick={fetchTeachersAndSubmissions}>
                    Retry
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Submissions List */}
          {submissionsLoading ? (
            <div className="space-y-4 py-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Card key={`resource-submissions-loading-${index}`}>
                  <CardHeader className="space-y-3 p-4 sm:p-6">
                    <ShimmerSkeleton className="h-5 w-1/2" />
                    <ShimmerSkeleton className="h-4 w-1/3" />
                  </CardHeader>
                  <CardContent className="space-y-3 p-4 sm:p-6 pt-0">
                    <ShimmerSkeleton className="h-4 w-full" />
                    <ShimmerSkeleton className="h-4 w-5/6" />
                    <ShimmerSkeleton className="h-20 w-full rounded-lg" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : submissions.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Upload className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-base sm:text-lg font-medium text-gray-900 mb-2">No Submissions Yet</h3>
              <p className="text-xs sm:text-sm text-gray-600 mb-4 max-w-md mx-auto">
                Start sharing your work with teachers to get feedback and guidance.
              </p>
              <Button onClick={openSubmissionDialog} className="text-xs sm:text-sm">
                <Plus className="h-4 w-4 mr-2" />
                Create First Submission
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((submission) => (
                <Card key={submission.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3 p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base sm:text-lg">{submission.title}</CardTitle>
                        {submission.description && (
                          <p className="text-xs sm:text-sm text-gray-600 mt-1">{submission.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-gray-500 mt-2">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Submitted {new Date(submission.submittedAt).toLocaleDateString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {submission.teachers.length} teacher{submission.teachers.length !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                      <Badge variant={submission.teacherRemarks.length > 0 ? 'default' : 'secondary'} className="self-start sm:self-auto text-xs">
                        {submission.teacherRemarks.length > 0 ? 'Has Feedback' : 'Pending Review'}
                      </Badge>
                    </div>
                  </CardHeader>
                  
                  <CardContent className="space-y-3 p-4 sm:p-6 pt-0">
                    {/* Content Preview */}
                    {submission.content && (
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs sm:text-sm text-gray-800 line-clamp-3">{submission.content}</p>
                      </div>
                    )}
                    
                    {/* File Attachment */}
                    {submission.fileUrl && submission.fileName && (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 bg-blue-50 rounded-lg">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <FileText className="h-5 w-5 text-blue-600 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm font-medium text-blue-900 truncate">{submission.fileName}</p>
                            {submission.fileSize && (
                              <p className="text-xs text-blue-700">
                                {(submission.fileSize / 1024 / 1024).toFixed(2)} MB
                              </p>
                            )}
                          </div>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => window.open(submission.fileUrl, '_blank')}
                          className="w-full sm:w-auto text-xs sm:text-sm"
                        >
                          <ExternalLink className="h-3.5 w-3.5 mr-1" />
                          Open File
                        </Button>
                      </div>
                    )}
                    
                    {/* Teachers */}
                    <div>
                      <p className="text-xs sm:text-sm font-medium text-gray-700 mb-2">Sent to:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {submission.teachers.map((teacher) => (
                          <Badge key={teacher.id} variant="outline" className="text-xs">
                            {teacher.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    
                    {/* Teacher Remarks */}
                    {submission.teacherRemarks.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <p className="text-xs sm:text-sm font-medium text-gray-700">Teacher Feedback:</p>
                        {submission.teacherRemarks.map((remark) => (
                          <div key={remark.id} className="bg-green-50 p-3 rounded-lg border-l-4 border-green-200">
                            <div className="flex items-start justify-between mb-1 gap-2">
                              <p className="text-xs sm:text-sm font-medium text-green-900">{remark.teacher.name}</p>
                              <p className="text-xs text-green-600 shrink-0">
                                {new Date(remark.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <p className="text-xs sm:text-sm text-green-800">{remark.remark}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog open={isDiscardDialogOpen} onOpenChange={setIsDiscardDialogOpen}>
        <AlertDialogContent className="max-w-[95vw] sm:max-w-md p-4 sm:p-6 rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base sm:text-lg">Discard submission draft?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs sm:text-sm">
              You have unsaved changes in this submission. Discarding will remove your draft.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
            <AlertDialogCancel className="w-full sm:w-auto">Keep Editing</AlertDialogCancel>
            <AlertDialogAction onClick={discardSubmissionChanges} className="w-full sm:w-auto">
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
